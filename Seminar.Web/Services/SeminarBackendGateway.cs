using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.Extensions.Options;
using Seminar.Web.Models;

namespace Seminar.Web.Services;

public sealed class SeminarBackendGateway : ISeminarBackendGateway
{
    private readonly HttpClient _httpClient;
    private readonly BackendOptions _options;

    public SeminarBackendGateway(HttpClient httpClient, IOptions<BackendOptions> options)
    {
        _httpClient = httpClient;
        _options = options.Value;

        if (!string.IsNullOrWhiteSpace(_options.ApiBaseUrl))
        {
            _httpClient.BaseAddress = new Uri(_options.ApiBaseUrl, UriKind.Absolute);
        }
    }

    public async Task<LatestPublicVideosViewModel> GetLatestPublicVideosAsync(CancellationToken cancellationToken)
    {
        if (!HasRemoteBackend()) return new LatestPublicVideosViewModel();
        // _latest cannot be a creator handle. Reuse the existing public API Gateway route.
        return await _httpClient.GetFromJsonAsync<LatestPublicVideosViewModel>("public/_latest", cancellationToken)
            ?? new LatestPublicVideosViewModel();
    }

    public async Task<HomePageViewModel> GetHomePageAsync(CancellationToken cancellationToken)
        => await TryGetAsync<HomePageViewModel>("content/home", BuildMockHomePage(), cancellationToken);

    public async Task<RegistrationPageViewModel> GetRegistrationPageAsync(CancellationToken cancellationToken)
        => await TryGetAsync<RegistrationPageViewModel>("content/registration", BuildMockRegistrationPage(), cancellationToken);

    public async Task<LoginPageViewModel> GetLoginPageAsync(CancellationToken cancellationToken)
        => await TryGetAsync<LoginPageViewModel>("content/login", new LoginPageViewModel
        {
            Title = "Member login",
            Description = "Log in with the email address and password you created after verifying your account."
        }, cancellationToken);

    public async Task<RegistrationResult> RegisterUserAsync(SignupInputModel input, CancellationToken cancellationToken)
    {
        if (!HasRemoteBackend())
        {
            return new RegistrationResult
            {
                Success = true,
                RequiresVerification = true,
                VerificationChannel = "email",
                MaskedDestination = input.EmailAddress
            };
        }

        return await TryPostAsync("auth/register", input, new RegistrationResult
        {
            Success = true,
            RequiresVerification = true,
            VerificationChannel = "email",
            MaskedDestination = input.EmailAddress
        }, cancellationToken);
    }

    public async Task<VerificationResult> VerifyUserAsync(VerificationInputModel input, CancellationToken cancellationToken)
    {
        if (!HasRemoteBackend())
        {
            return new VerificationResult { Success = true };
        }

        return await TryPostAsync("auth/verify", input, new VerificationResult { Success = true }, cancellationToken);
    }

    public async Task<PublicCreatorPageViewModel?> GetPublicCreatorPageAsync(string pageHandle, CancellationToken cancellationToken)
    {
        if (!HasRemoteBackend())
        {
            return BuildMockPublicCreatorPage(pageHandle);
        }

        try
        {
            using var response = await _httpClient.GetAsync($"public/{Uri.EscapeDataString(pageHandle)}", cancellationToken);
            if (response.StatusCode == System.Net.HttpStatusCode.NotFound)
            {
                return null;
            }

            var body = await response.Content.ReadAsStringAsync(cancellationToken);
            if (!response.IsSuccessStatusCode)
            {
                throw new InvalidOperationException(ReadErrorMessage(body));
            }

            var payload = JsonSerializer.Deserialize<PublicCreatorPageViewModel>(body, new JsonSerializerOptions(JsonSerializerDefaults.Web));
            return payload;
        }
        catch (Exception ex) when (_options.UseMockFallback && ShouldUseFallback(ex))
        {
            return BuildMockPublicCreatorPage(pageHandle);
        }
    }

    public async Task<PublicVideoPageViewModel?> GetPublicVideoPageAsync(string pageHandle, string videoId, CancellationToken cancellationToken)
    {
        if (!HasRemoteBackend())
        {
            return BuildMockPublicVideoPage(pageHandle, videoId);
        }

        try
        {
            using var response = await _httpClient.GetAsync($"public/{Uri.EscapeDataString(pageHandle)}/videos/{Uri.EscapeDataString(videoId)}", cancellationToken);
            if (response.StatusCode == System.Net.HttpStatusCode.NotFound)
            {
                return null;
            }

            var body = await response.Content.ReadAsStringAsync(cancellationToken);
            if (!response.IsSuccessStatusCode)
            {
                throw new InvalidOperationException(ReadErrorMessage(body));
            }

            var payload = JsonSerializer.Deserialize<PublicVideoPageViewModel>(body, new JsonSerializerOptions(JsonSerializerDefaults.Web));
            return payload;
        }
        catch (Exception ex) when (_options.UseMockFallback && ShouldUseFallback(ex))
        {
            return BuildMockPublicVideoPage(pageHandle, videoId);
        }
    }

    public async Task<PasswordResetRequestResult> RequestPasswordResetAsync(PasswordResetRequestInputModel input, CancellationToken cancellationToken)
    {
        if (!HasRemoteBackend())
        {
            return new PasswordResetRequestResult
            {
                Success = true,
                Message = "A reset email has been sent."
            };
        }

        return await TryPostAsync("auth/password-reset/request", input, new PasswordResetRequestResult
        {
            Success = true,
            Message = "A reset email has been sent."
        }, cancellationToken);
    }

    public async Task<PasswordResetResult> ResetPasswordAsync(PasswordResetInputModel input, CancellationToken cancellationToken)
    {
        if (!HasRemoteBackend())
        {
            return new PasswordResetResult
            {
                Success = true,
                Message = "Success"
            };
        }

        return await TryPostAsync("auth/password-reset/complete", input, new PasswordResetResult
        {
            Success = true,
            Message = "Success"
        }, cancellationToken);
    }

    public async Task<LoginResult> LoginAsync(LoginInputModel input, CancellationToken cancellationToken)
    {
        if (!HasRemoteBackend())
        {
            return new LoginResult
            {
                Success = true,
                Session = new UserSession
                {
                    EmailAddress = input.EmailAddress,
                    Name = input.EmailAddress.Split('@')[0]
                }
            };
        }

        return await TryPostAsync("auth/login", input, new LoginResult
        {
            Success = true,
            Session = new UserSession
            {
                EmailAddress = input.EmailAddress,
                Name = input.EmailAddress.Split('@')[0]
            }
        }, cancellationToken);
    }

    public async Task<UserProfileUpdateResult> UpdateUserProfileAsync(string emailAddress, UserProfileUpdateInputModel input, CancellationToken cancellationToken)
    {
        if (!HasRemoteBackend())
        {
            return new UserProfileUpdateResult
            {
                Success = true,
                UserInformation = new UserInformationViewModel
                {
                    Name = input.Name,
                    EmailAddress = emailAddress,
                    PhoneNumber = input.PhoneNumber,
                    PageHandle = input.PageHandle,
                    MarketingEmailAddress = string.IsNullOrWhiteSpace(input.MarketingEmailAddress) ? emailAddress : input.MarketingEmailAddress,
                    MarketingPhoneNumber = string.IsNullOrWhiteSpace(input.MarketingPhoneNumber) ? input.PhoneNumber : input.MarketingPhoneNumber,
                    ProfileImageUrl = string.Empty
                }
            };
        }

        return await TryPutAsync($"dashboard/{Uri.EscapeDataString(emailAddress)}", input, new UserProfileUpdateResult
        {
            Success = true,
            UserInformation = new UserInformationViewModel
            {
                Name = input.Name,
                EmailAddress = emailAddress,
                PhoneNumber = input.PhoneNumber,
                PageHandle = input.PageHandle,
                MarketingEmailAddress = string.IsNullOrWhiteSpace(input.MarketingEmailAddress) ? emailAddress : input.MarketingEmailAddress,
                MarketingPhoneNumber = string.IsNullOrWhiteSpace(input.MarketingPhoneNumber) ? input.PhoneNumber : input.MarketingPhoneNumber,
                ProfileImageUrl = string.Empty
            }
        }, cancellationToken);
    }

    public async Task<ProfileImageUploadPreparationResult> PrepareProfileImageUploadAsync(string emailAddress, ProfileImageUploadPreparationInputModel input, CancellationToken cancellationToken)
    {
        if (!HasRemoteBackend())
        {
            return new ProfileImageUploadPreparationResult
            {
                Success = true,
                UploadUrl = "https://example.com/mock-profile-upload",
                ProfileImageObjectKey = $"profiles/{emailAddress}/{input.FileName}",
                ProfileImageBucketName = "67cast-thumbnail",
                Headers = new Dictionary<string, string>
                {
                    ["Content-Type"] = input.ContentType
                }
            };
        }

        return await TryPostAsync($"dashboard/{Uri.EscapeDataString(emailAddress)}/profile-image/presign", input, new ProfileImageUploadPreparationResult
        {
            Success = true,
            UploadUrl = "https://example.com/mock-profile-upload",
            ProfileImageObjectKey = $"profiles/{emailAddress}/{input.FileName}",
            ProfileImageBucketName = "67cast-thumbnail",
            Headers = new Dictionary<string, string>
            {
                ["Content-Type"] = input.ContentType
            }
        }, cancellationToken);
    }

    public async Task<ProfileImageUploadCompleteResult> CompleteProfileImageUploadAsync(string emailAddress, ProfileImageUploadCompleteInputModel input, CancellationToken cancellationToken)
    {
        if (!HasRemoteBackend())
        {
            return new ProfileImageUploadCompleteResult
            {
                Success = true,
                UserInformation = new UserInformationViewModel
                {
                    Name = emailAddress.Split('@')[0],
                    EmailAddress = emailAddress,
                    PhoneNumber = string.Empty,
                    PageHandle = string.Empty,
                    MarketingEmailAddress = emailAddress,
                    MarketingPhoneNumber = string.Empty,
                    ProfileImageUrl = "https://example.com/mock-profile-image.png"
                }
            };
        }

        return await TryPutAsync($"dashboard/{Uri.EscapeDataString(emailAddress)}/profile-image", input, new ProfileImageUploadCompleteResult
        {
            Success = true,
            UserInformation = new UserInformationViewModel
            {
                Name = emailAddress.Split('@')[0],
                EmailAddress = emailAddress,
                PhoneNumber = string.Empty,
                PageHandle = string.Empty,
                MarketingEmailAddress = emailAddress,
                MarketingPhoneNumber = string.Empty,
                ProfileImageUrl = "https://example.com/mock-profile-image.png"
            }
        }, cancellationToken);
    }

    public async Task<DashboardVideoUploadPreparationResult> PrepareDashboardVideoUploadAsync(string emailAddress, DashboardVideoUploadInputModel input, CancellationToken cancellationToken)
    {
        if (!HasRemoteBackend())
        {
            var objectKey = $"videos/{emailAddress}/{DateTimeOffset.UtcNow:yyyyMMddTHHmmssZ}-{input.FileName}";
            var thumbnailObjectKey = $"thumbnails/{emailAddress}/{DateTimeOffset.UtcNow:yyyyMMddTHHmmssZ}-{input.ThumbnailFileName}";
            return new DashboardVideoUploadPreparationResult
            {
                Success = true,
                UploadUrl = "https://example.com/mock-upload",
                ObjectKey = objectKey,
                BucketName = "67cast",
                Headers = new Dictionary<string, string>
                {
                    ["Content-Type"] = input.ContentType
                },
                ThumbnailUploadUrl = "https://example.com/mock-thumbnail-upload",
                ThumbnailObjectKey = thumbnailObjectKey,
                ThumbnailBucketName = "67cast-thumbnail",
                ThumbnailHeaders = new Dictionary<string, string>
                {
                    ["Content-Type"] = input.ThumbnailContentType
                },
            };
        }

        return await TryPostAsync($"dashboard/{Uri.EscapeDataString(emailAddress)}/videos/presign", input, new DashboardVideoUploadPreparationResult
        {
            Success = true,
            UploadUrl = "https://example.com/mock-upload",
            ObjectKey = $"videos/{emailAddress}/{input.FileName}",
            BucketName = "67cast",
            Headers = new Dictionary<string, string>
            {
                ["Content-Type"] = input.ContentType
            },
            ThumbnailUploadUrl = "https://example.com/mock-thumbnail-upload",
            ThumbnailObjectKey = $"thumbnails/{emailAddress}/{input.ThumbnailFileName}",
            ThumbnailBucketName = "67cast-thumbnail",
            ThumbnailHeaders = new Dictionary<string, string>
            {
                ["Content-Type"] = input.ThumbnailContentType
            },
        }, cancellationToken);
    }

    public async Task<DashboardVideoUploadResult> CompleteDashboardVideoUploadAsync(string emailAddress, DashboardVideoUploadCompleteInputModel input, CancellationToken cancellationToken)
    {
        if (!HasRemoteBackend())
        {
            return new DashboardVideoUploadResult
            {
                Success = true,
                Message = "Video uploaded successfully.",
                UploadedVideo = new UploadedVideoViewModel
                {
                    VideoId = Guid.NewGuid().ToString("N"),
                    VideoName = input.VideoName,
                    FileName = input.FileName,
                    EmailAddress = emailAddress,
                    DateUploaded = DateTimeOffset.UtcNow.ToString("O"),
                    DatePublished = string.Empty,
                    IsPublished = false,
                    Gateway = input.Gateway,
                    BucketName = "67cast",
                    ObjectKey = input.ObjectKey,
                    ThumbnailBucketName = "67cast-thumbnail",
                    ThumbnailObjectKey = input.ThumbnailObjectKey,
                    ThumbnailUrl = "https://example.com/mock-thumbnail.png"
                }
            };
        }

        return await TryPostAsync($"dashboard/{Uri.EscapeDataString(emailAddress)}/videos", input, new DashboardVideoUploadResult
        {
            Success = true,
            Message = "Video uploaded successfully.",
            UploadedVideo = new UploadedVideoViewModel
            {
                VideoId = Guid.NewGuid().ToString("N"),
                VideoName = input.VideoName,
                FileName = input.FileName,
                EmailAddress = emailAddress,
                DateUploaded = DateTimeOffset.UtcNow.ToString("O"),
                DatePublished = string.Empty,
                IsPublished = false,
                Gateway = input.Gateway,
                BucketName = "67cast",
                ObjectKey = input.ObjectKey,
                ThumbnailBucketName = "67cast-thumbnail",
                ThumbnailObjectKey = input.ThumbnailObjectKey,
                ThumbnailUrl = "https://example.com/mock-thumbnail.png"
            }
        }, cancellationToken);
    }

    public async Task<VideoMetadataUpdateResult> UpdateVideoMetadataAsync(string emailAddress, string videoId, VideoMetadataUpdateInputModel input, CancellationToken cancellationToken)
    {
        if (!HasRemoteBackend())
        {
            return new VideoMetadataUpdateResult
            {
                Success = true,
                UploadedVideo = new UploadedVideoViewModel
                {
                    VideoId = videoId,
                    VideoName = input.VideoName,
                    CaptionsVtt = input.CaptionsVtt ?? string.Empty,
                    CaptionsLanguage = input.CaptionsLanguage ?? "en",
                    Transcript = input.Transcript ?? string.Empty,
                    AudioDescriptionUrl = input.AudioDescriptionUrl ?? string.Empty,
                    FileName = "uploaded-video.mp4",
                    EmailAddress = emailAddress,
                    DateUploaded = DateTimeOffset.UtcNow.ToString("O"),
                    DatePublished = string.Empty,
                    IsPublished = false,
                    Gateway = new Dictionary<string, object>(),
                    BucketName = "67cast",
                    ObjectKey = $"videos/{emailAddress}/uploaded-video.mp4",
                    ThumbnailBucketName = "67cast-thumbnail",
                    ThumbnailObjectKey = $"thumbnails/{emailAddress}/uploaded-video.png",
                    ThumbnailUrl = "https://example.com/mock-thumbnail.png"
                }
            };
        }

        return await TryPutAsync($"dashboard/{Uri.EscapeDataString(emailAddress)}/videos/{Uri.EscapeDataString(videoId)}/details", input, new VideoMetadataUpdateResult
        {
            Success = true,
            UploadedVideo = new UploadedVideoViewModel
            {
                VideoId = videoId,
                VideoName = input.VideoName,
                    CaptionsVtt = input.CaptionsVtt ?? string.Empty,
                    CaptionsLanguage = input.CaptionsLanguage ?? "en",
                    Transcript = input.Transcript ?? string.Empty,
                    AudioDescriptionUrl = input.AudioDescriptionUrl ?? string.Empty,
                FileName = "uploaded-video.mp4",
                EmailAddress = emailAddress,
                DateUploaded = DateTimeOffset.UtcNow.ToString("O"),
                DatePublished = string.Empty,
                IsPublished = false,
                Gateway = new Dictionary<string, object>(),
                BucketName = "67cast",
                ObjectKey = $"videos/{emailAddress}/uploaded-video.mp4",
                ThumbnailBucketName = "67cast-thumbnail",
                ThumbnailObjectKey = $"thumbnails/{emailAddress}/uploaded-video.png",
                ThumbnailUrl = "https://example.com/mock-thumbnail.png"
            }
        }, cancellationToken);
    }

    public async Task<VideoPublishUpdateResult> UpdateVideoPublishStatusAsync(string emailAddress, string videoId, VideoPublishUpdateInputModel input, CancellationToken cancellationToken)
    {
        if (!HasRemoteBackend())
        {
            return new VideoPublishUpdateResult
            {
                Success = true,
                UploadedVideo = new UploadedVideoViewModel
                {
                    VideoId = videoId,
                    VideoName = "Uploaded video",
                    FileName = "uploaded-video.mp4",
                    EmailAddress = emailAddress,
                    DateUploaded = DateTimeOffset.UtcNow.ToString("O"),
                    DatePublished = input.IsPublished ? DateTimeOffset.UtcNow.ToString("O") : string.Empty,
                    IsPublished = input.IsPublished,
                    Gateway = new Dictionary<string, object>(),
                    BucketName = "67cast",
                    ObjectKey = $"videos/{emailAddress}/uploaded-video.mp4",
                    ThumbnailBucketName = "67cast-thumbnail",
                    ThumbnailObjectKey = $"thumbnails/{emailAddress}/uploaded-video.png",
                    ThumbnailUrl = "https://example.com/mock-thumbnail.png"
                }
            };
        }

        return await TryPutAsync($"dashboard/{Uri.EscapeDataString(emailAddress)}/videos/{Uri.EscapeDataString(videoId)}", input, new VideoPublishUpdateResult
        {
            Success = true,
            UploadedVideo = new UploadedVideoViewModel
            {
                VideoId = videoId,
                VideoName = "Uploaded video",
                FileName = "uploaded-video.mp4",
                EmailAddress = emailAddress,
                DateUploaded = DateTimeOffset.UtcNow.ToString("O"),
                DatePublished = input.IsPublished ? DateTimeOffset.UtcNow.ToString("O") : string.Empty,
                IsPublished = input.IsPublished,
                Gateway = new Dictionary<string, object>(),
                BucketName = "67cast",
                ObjectKey = $"videos/{emailAddress}/uploaded-video.mp4",
                ThumbnailBucketName = "67cast-thumbnail",
                ThumbnailObjectKey = $"thumbnails/{emailAddress}/uploaded-video.png",
                ThumbnailUrl = "https://example.com/mock-thumbnail.png"
            }
        }, cancellationToken);
    }

    public async Task<VideoDeleteResult> DeleteVideoAsync(string emailAddress, string videoId, CancellationToken cancellationToken)
    {
        if (!HasRemoteBackend())
        {
            return new VideoDeleteResult
            {
                Success = true,
                VideoId = videoId
            };
        }

        return await TryDeleteAsync($"dashboard/{Uri.EscapeDataString(emailAddress)}/videos/{Uri.EscapeDataString(videoId)}", new VideoDeleteResult
        {
            Success = true,
            VideoId = videoId
        }, cancellationToken);
    }

    public async Task<ThumbnailUploadPreparationResult> PrepareThumbnailUploadAsync(string emailAddress, string videoId, ThumbnailUploadPreparationInputModel input, CancellationToken cancellationToken)
    {
        if (!HasRemoteBackend())
        {
            return new ThumbnailUploadPreparationResult
            {
                Success = true,
                UploadUrl = "https://example.com/mock-thumbnail-upload",
                ThumbnailObjectKey = $"thumbnails/{emailAddress}/{videoId}-{input.FileName}",
                ThumbnailBucketName = "67cast-thumbnail",
                Headers = new Dictionary<string, string>
                {
                    ["Content-Type"] = input.ContentType
                }
            };
        }

        return await TryPostAsync($"dashboard/{Uri.EscapeDataString(emailAddress)}/videos/{Uri.EscapeDataString(videoId)}/thumbnail/presign", input, new ThumbnailUploadPreparationResult
        {
            Success = true,
            UploadUrl = "https://example.com/mock-thumbnail-upload",
            ThumbnailObjectKey = $"thumbnails/{emailAddress}/{videoId}-{input.FileName}",
            ThumbnailBucketName = "67cast-thumbnail",
            Headers = new Dictionary<string, string>
            {
                ["Content-Type"] = input.ContentType
            }
        }, cancellationToken);
    }

    public async Task<ThumbnailUploadCompleteResult> CompleteThumbnailUploadAsync(string emailAddress, string videoId, ThumbnailUploadCompleteInputModel input, CancellationToken cancellationToken)
    {
        if (!HasRemoteBackend())
        {
            return new ThumbnailUploadCompleteResult
            {
                Success = true,
                UploadedVideo = new UploadedVideoViewModel
                {
                    VideoId = videoId,
                    VideoName = "Uploaded video",
                    FileName = "uploaded-video.mp4",
                    EmailAddress = emailAddress,
                    DateUploaded = DateTimeOffset.UtcNow.ToString("O"),
                    DatePublished = string.Empty,
                    IsPublished = false,
                    Gateway = new Dictionary<string, object>(),
                    BucketName = "67cast",
                    ObjectKey = $"videos/{emailAddress}/uploaded-video.mp4",
                    ThumbnailBucketName = "67cast-thumbnail",
                    ThumbnailObjectKey = input.ThumbnailObjectKey,
                    ThumbnailUrl = "https://example.com/mock-thumbnail.png"
                }
            };
        }

        return await TryPutAsync($"dashboard/{Uri.EscapeDataString(emailAddress)}/videos/{Uri.EscapeDataString(videoId)}/thumbnail", input, new ThumbnailUploadCompleteResult
        {
            Success = true,
            UploadedVideo = new UploadedVideoViewModel
            {
                VideoId = videoId,
                VideoName = "Uploaded video",
                FileName = "uploaded-video.mp4",
                EmailAddress = emailAddress,
                DateUploaded = DateTimeOffset.UtcNow.ToString("O"),
                DatePublished = string.Empty,
                IsPublished = false,
                Gateway = new Dictionary<string, object>(),
                BucketName = "67cast",
                ObjectKey = $"videos/{emailAddress}/uploaded-video.mp4",
                ThumbnailBucketName = "67cast-thumbnail",
                ThumbnailObjectKey = input.ThumbnailObjectKey,
                ThumbnailUrl = "https://example.com/mock-thumbnail.png"
            }
        }, cancellationToken);
    }

    private async Task<TResponse> TryPostAsync<TRequest, TResponse>(
        string path,
        TRequest request,
        TResponse fallback,
        CancellationToken cancellationToken)
        where TResponse : class
    {
        try
        {
            using var response = await _httpClient.PostAsJsonAsync(path, request, cancellationToken);
            var body = await response.Content.ReadAsStringAsync(cancellationToken);
            if (!response.IsSuccessStatusCode)
            {
                throw new InvalidOperationException(ReadErrorMessage(body));
            }

            var payload = JsonSerializer.Deserialize<TResponse>(body, new JsonSerializerOptions(JsonSerializerDefaults.Web));
            return payload ?? fallback;
        }
        catch (Exception ex) when (_options.UseMockFallback && ShouldUseFallback(ex))
        {
            return fallback;
        }
    }

    private async Task<TResponse> TryPutAsync<TRequest, TResponse>(
        string path,
        TRequest request,
        TResponse fallback,
        CancellationToken cancellationToken)
        where TResponse : class
    {
        try
        {
            using var response = await _httpClient.PutAsJsonAsync(path, request, cancellationToken);
            var body = await response.Content.ReadAsStringAsync(cancellationToken);
            if (!response.IsSuccessStatusCode)
            {
                throw new InvalidOperationException(ReadErrorMessage(body));
            }

            var payload = JsonSerializer.Deserialize<TResponse>(body, new JsonSerializerOptions(JsonSerializerDefaults.Web));
            return payload ?? fallback;
        }
        catch (Exception ex) when (_options.UseMockFallback && ShouldUseFallback(ex))
        {
            return fallback;
        }
    }

    private async Task<TResponse> TryDeleteAsync<TResponse>(
        string path,
        TResponse fallback,
        CancellationToken cancellationToken)
        where TResponse : class
    {
        try
        {
            using var response = await _httpClient.DeleteAsync(path, cancellationToken);
            var body = await response.Content.ReadAsStringAsync(cancellationToken);
            if (!response.IsSuccessStatusCode)
            {
                throw new InvalidOperationException(ReadErrorMessage(body));
            }

            var payload = JsonSerializer.Deserialize<TResponse>(body, new JsonSerializerOptions(JsonSerializerDefaults.Web));
            return payload ?? fallback;
        }
        catch (Exception ex) when (_options.UseMockFallback && ShouldUseFallback(ex))
        {
            return fallback;
        }
    }

    private async Task<TModel> TryGetAsync<TModel>(string path, TModel fallback, CancellationToken cancellationToken)
    {
        if (!HasRemoteBackend())
        {
            return fallback;
        }

        try
        {
            return await _httpClient.GetFromJsonAsync<TModel>(path, cancellationToken) ?? fallback;
        }
        catch (Exception ex) when (_options.UseMockFallback && ShouldUseFallback(ex))
        {
            return fallback;
        }
    }

    private bool HasRemoteBackend() => !string.IsNullOrWhiteSpace(_options.ApiBaseUrl);

    private static bool ShouldUseFallback(Exception exception)
        => exception is HttpRequestException or TaskCanceledException or NotSupportedException or JsonException;

    private static string ReadErrorMessage(string body)
    {
        if (string.IsNullOrWhiteSpace(body))
        {
            return "The request could not be completed.";
        }

        try
        {
            using var document = JsonDocument.Parse(body);
            var root = document.RootElement;

            if (root.TryGetProperty("errorMessage", out var errorMessage) && errorMessage.ValueKind == JsonValueKind.String)
            {
                return errorMessage.GetString() ?? "The request could not be completed.";
            }

            if (root.TryGetProperty("message", out var message) && message.ValueKind == JsonValueKind.String)
            {
                return message.GetString() ?? "The request could not be completed.";
            }

            if (root.TryGetProperty("title", out var title) && title.ValueKind == JsonValueKind.String)
            {
                return title.GetString() ?? "The request could not be completed.";
            }
        }
        catch
        {
        }

        return "The request could not be completed.";
    }

    private static HomePageViewModel BuildMockHomePage() => new()
    {
        Title = "Virginia Seminar Hosting",
        HeroText = "Plan seminars that connect communities, presenters, and practical learning.",
        Overview = "This site is designed to route every page through a backend-driven experience so seminar details, registration content, and media can all come from your database and AWS services.",
        Highlights = new[]
        {
            "Dynamic page content loaded from a backend service",
            "Registration, verification, and login flow for creator access",
            "Protected member dashboard with contact details and downloadable seminar video"
        }
    };

    private static RegistrationPageViewModel BuildMockRegistrationPage() => new()
    {
        Title = "Video creator signup",
        Description = "Create your account to post videos, manage your content, and unlock member tools.",
        VerificationMessage = "After signup, we will send a six-digit verification code to confirm your email address or phone number."
    };

    private static DashboardViewModel BuildMockDashboard(string emailAddress, string name) => new()
    {
        Title = "67Cast Dashboard",
        WelcomeMessage = $"Welcome back, {name}.",
        Description = "This dashboard allows you to upload videos, customize your video access gateways, review and download lead information and monitor revenue.",
        UserInformation = new UserInformationViewModel
        {
            Name = name,
            EmailAddress = emailAddress,
            PhoneNumber = "(804) 555-0132",
            PageHandle = string.Empty,
            MarketingEmailAddress = emailAddress,
            MarketingPhoneNumber = "(804) 555-0132",
            ProfileImageUrl = string.Empty
        },
        Video = new VideoAssetViewModel
        {
            Title = "Featured seminar session",
            Description = "Download or stream the latest hosted seminar video from Amazon S3 through the backend.",
            DownloadUrl = "https://example-bucket.s3.amazonaws.com/seminars/marshall-hawkins-intro.mp4"
        },
        UploadedVideos = Array.Empty<UploadedVideoViewModel>()
    };

    private static PublicCreatorPageViewModel BuildMockPublicCreatorPage(string pageHandle) => new()
    {
        Title = $"@{pageHandle} on 67cast",
        Description = "Published creator videos appear below.",
        PageHandle = pageHandle,
        CreatorName = "67cast Creator",
        ProfileImageUrl = string.Empty,
        Videos = new[]
        {
            new UploadedVideoViewModel
            {
                VideoId = Guid.NewGuid().ToString("N"),
                VideoName = "Featured published video",
                FileName = "featured-video.mp4",
                EmailAddress = "creator@example.com",
                DateUploaded = DateTimeOffset.UtcNow.ToString("O"),
                DatePublished = DateTimeOffset.UtcNow.ToString("O"),
                IsPublished = true,
                ThumbnailUrl = "https://example.com/mock-thumbnail.png"
            }
        }
    };

    private static PublicVideoPageViewModel BuildMockPublicVideoPage(string pageHandle, string videoId) => new()
    {
        Title = "Featured published video",
        Description = "Watch this published creator video on 67cast.",
        PageHandle = pageHandle,
        CreatorName = "67cast Creator",
        ProfileImageUrl = string.Empty,
        PlaybackUrl = "https://example.com/mock-video.mp4",
        Video = new UploadedVideoViewModel
        {
            VideoId = videoId,
            VideoName = "Featured published video",
            FileName = "featured-video.mp4",
            EmailAddress = "creator@example.com",
            DateUploaded = DateTimeOffset.UtcNow.ToString("O"),
            DatePublished = DateTimeOffset.UtcNow.ToString("O"),
            IsPublished = true,
            ThumbnailUrl = "https://example.com/mock-thumbnail.png",
            ObjectKey = "videos/creator/featured-video.mp4"
        }
    };

    public async Task<DashboardViewModel> GetDashboardAsync(string emailAddress, string name, CancellationToken cancellationToken)
        => await TryGetAsync($"dashboard/{Uri.EscapeDataString(emailAddress)}", BuildMockDashboard(emailAddress, name), cancellationToken);
}
