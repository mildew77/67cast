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

if __name__ == '__main__':
    unittest.main()
