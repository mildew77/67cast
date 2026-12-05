import importlib.util
import json
from pathlib import Path
import sys
import types
import unittest
from unittest.mock import Mock

# Keep unit tests offline and independent of AWS credentials.
boto = types.ModuleType('boto3')
boto.resource = Mock()
boto.client = Mock()
errors = types.ModuleType('botocore.exceptions')
errors.ClientError = type('ClientError', (Exception,), {})
sys.modules['boto3'] = boto
sys.modules['botocore'] = types.ModuleType('botocore')
sys.modules['botocore.exceptions'] = errors
spec = importlib.util.spec_from_file_location('dashboard', Path(__file__).parents[1] / 'lambdas/dashboard_handler.py')
dashboard = importlib.util.module_from_spec(spec)
spec.loader.exec_module(dashboard)

class VideoAccessibilityTests(unittest.TestCase):
    def test_valid_accessibility_metadata(self):
        self.assertEqual('', dashboard._validate_accessibility({
            'captionsVtt': 'WEBVTT\n\n00:00.000 --> 00:01.000\nHello\n',
            'captionsLanguage': 'en-US', 'transcript': 'A presenter says hello.',
            'audioDescriptionUrl': 'https://example.com/described.mp4'}))

    def test_rejects_invalid_and_oversized_metadata(self):
        for fields in [
            {'captionsVtt': 'WEBVTT'}, {'captionsVtt': 'Not captions -->'},
            {'captionsLanguage': 'not a language'}, {'transcript': '界' * 40000},
            {'audioDescriptionUrl': 'javascript:alert(1)'},
            {'audioDescriptionUrl': 'https://user:password@example.com/video'},
            {'audioDescriptionUrl': 'https://'},
        ]:
            with self.subTest(fields=list(fields)):
                self.assertTrue(dashboard._validate_accessibility(fields))

    def test_legacy_videos_serialize_without_accessibility_fields(self):
        result = dashboard._serialize_video({'videoId': 'example'})
        self.assertEqual('', result['captionsVtt'])
        self.assertEqual('en', result['captionsLanguage'])
        self.assertEqual('', result['transcript'])

    def test_metadata_is_persisted_and_rename_preserves_existing_captions(self):
        record = {'videoId': 'example', 'emailAddress': 'creator@example.com', 'captionsVtt': 'WEBVTT\n\n00:00.000 --> 00:01.000\nHello\n'}
        dashboard._table = Mock()
        dashboard._table.get_item.return_value = {'Item': {'emailAddress': 'creator@example.com'}}
        dashboard._videos_table = Mock()
        dashboard._videos_table.get_item.side_effect = lambda **kwargs: {'Item': dict(record)}
        def update(**kwargs):
            record.update({k.lstrip(':'): v for k, v in kwargs['ExpressionAttributeValues'].items()})
        dashboard._videos_table.update_item.side_effect = update
        event = {'httpMethod': 'PUT', 'path': '/dashboard/creator@example.com/videos/example/details',
                 'pathParameters': {'emailAddress': 'creator@example.com', 'videoId': 'example'},
                 'body': json.dumps({'videoName': 'Renamed', 'transcript': 'Hello, from a presenter.'})}
        result = dashboard.lambda_handler(event, None)
        self.assertEqual(200, result['statusCode'])
        video = json.loads(result['body'])['uploadedVideo']
        self.assertEqual('Hello, from a presenter.', video['transcript'])
        self.assertTrue(video['captionsVtt'].startswith('WEBVTT'))
        self.assertEqual('Renamed', video['videoName'])

    def test_invalid_metadata_never_mutates_a_video(self):
        dashboard._table = Mock()
        dashboard._table.get_item.return_value = {'Item': {'emailAddress': 'creator@example.com'}}
        dashboard._videos_table = Mock()
        dashboard._videos_table.get_item.return_value = {'Item': {'emailAddress': 'creator@example.com'}}
        event = {'httpMethod': 'PUT', 'path': '/dashboard/creator@example.com/videos/example/details',
                 'pathParameters': {'emailAddress': 'creator@example.com', 'videoId': 'example'},
                 'body': json.dumps({'videoName': 'Example', 'audioDescriptionUrl': 'http://example.com'})}
        self.assertEqual(400, dashboard.lambda_handler(event, None)['statusCode'])
        dashboard._videos_table.update_item.assert_not_called()

class LatestPublicVideoTests(unittest.TestCase):
    def setUp(self):
        dashboard._table = Mock()
        dashboard._handles_table = Mock()
        dashboard._videos_table = Mock()
        dashboard._s3 = Mock()
        dashboard._s3.generate_presigned_url.return_value = 'https://example.com/thumbnail.png'
        dashboard._table.get_item.return_value = {'Item': {'name': 'Example Creator', 'pageHandle': 'example'}}
        dashboard._handles_table.get_item.return_value = {'Item': {'emailAddress': 'creator@example.com'}}

    def video(self, number, **changes):
        return {'videoId': str(number), 'videoName': f'Video {number}', 'emailAddress': 'creator@example.com',
                'isPublished': True, 'datePublished': f'2026-12-{number:02d}T12:00:00Z',
                'thumbnailBucketName': 'test-thumbnails', 'thumbnailObjectKey': 'private/key.png',
                'captionsVtt': 'Private detail not needed by feed', **changes}

    def feed(self):
        response = dashboard.lambda_handler({'httpMethod': 'GET', 'path': '/public/_latest'}, None)
        self.assertEqual(200, response['statusCode'])
        self.assertEqual('no-store', response['headers']['Cache-Control'])
        return json.loads(response['body'])['videos']

    def test_follows_scan_pages_and_sorts_globally(self):
        dashboard._videos_table.scan.side_effect = [
            {'Items': [self.video(1), self.video(3, isPublished=False)], 'LastEvaluatedKey': {'videoId': '3'}},
            {'Items': [self.video(5), self.video(2)]},
        ]
        videos = self.feed()
        self.assertEqual(['5', '2', '1'], [v['videoId'] for v in videos])
        self.assertEqual({'videoId': '3'}, dashboard._videos_table.scan.call_args_list[1].kwargs['ExclusiveStartKey'])
        self.assertEqual({':published': True}, dashboard._videos_table.scan.call_args_list[0].kwargs['ExpressionAttributeValues'])
        self.assertEqual(1, dashboard._table.get_item.call_count)

    def test_keeps_only_twelve_newest_after_all_pages(self):
        dashboard._videos_table.scan.side_effect = [
            {'Items': [self.video(i) for i in range(1, 14)], 'LastEvaluatedKey': {'videoId': '13'}},
            {'Items': [self.video(20)]},
        ]
        self.assertEqual(['20'] + [str(i) for i in range(13, 2, -1)], [v['videoId'] for v in self.feed()])

    def test_returns_only_public_summary_fields(self):
        dashboard._videos_table.scan.return_value = {'Items': [self.video(1)]}
        video = self.feed()[0]
        self.assertEqual({'videoId', 'videoName', 'creatorName', 'pageHandle', 'datePublished', 'thumbnailUrl'}, set(video))
        self.assertEqual('example', video['pageHandle'])
        self.assertEqual('Example Creator', video['creatorName'])
        self.assertNotIn('private/key.png', json.dumps(video))
        self.assertNotIn('creator@example.com', json.dumps(video))

    def test_excludes_drafts_or_missing_publication_flags(self):
        draft = self.video(1, isPublished=False)
        missing = self.video(2)
        del missing['isPublished']
        dashboard._videos_table.scan.return_value = {'Items': [draft, missing]}
        self.assertEqual([], self.feed())
        dashboard._table.get_item.assert_not_called()

    def test_excludes_missing_creator_invalid_handle_and_stale_mapping(self):
        for user, owner in [({}, {}), ({'pageHandle': '_latest'}, {}), ({'pageHandle': 'old-handle'}, {'emailAddress': 'someone-else@example.com'})]:
            with self.subTest(user=user):
                dashboard._videos_table.scan.return_value = {'Items': [self.video(1)]}
                dashboard._table.get_item.return_value = {'Item': user}
                dashboard._handles_table.get_item.return_value = {'Item': owner}
                self.assertEqual([], self.feed())

    def test_empty_filtered_page_does_not_stop_pagination(self):
        dashboard._videos_table.scan.side_effect = [
            {'Items': [], 'LastEvaluatedKey': {'videoId': 'draft'}}, {'Items': [self.video(1)]}]
        self.assertEqual(['1'], [v['videoId'] for v in self.feed()])

    def test_orders_by_instant_instead_of_lexical_date_and_handles_legacy_dates(self):
        dashboard._videos_table.scan.return_value = {'Items': [
            self.video(1, datePublished='2026-12-01T14:00:00+02:00'),
            self.video(2, datePublished='2026-12-01T13:00:00Z'),
            self.video(3, datePublished='', dateUploaded='2026-12-01T11:00:00'),
        ]}
        self.assertEqual(['2', '1', '3'], [v['videoId'] for v in self.feed()])

if __name__ == '__main__':
    unittest.main()
