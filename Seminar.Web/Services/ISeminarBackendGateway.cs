using Seminar.Web.Models;

namespace Seminar.Web.Services;

public interface ISeminarBackendGateway
{
    Task<LatestPublicVideosViewModel> GetLatestPublicVideosAsync(CancellationToken cancellationToken);
    Task<HomePageViewModel> GetHomePageAsync(CancellationToken cancellationToken);
    Task<RegistrationPageViewModel> GetRegistrationPageAsync(CancellationToken cancellationToken);
    Task<LoginPageViewModel> GetLoginPageAsync(CancellationToken cancellationToken);
    Task<RegistrationResult> RegisterUserAsync(SignupInputModel input, CancellationToken cancellationToken);
    Task<VerificationResult> VerifyUserAsync(VerificationInputModel input, CancellationToken cancellationToken);
    Task<PasswordResetRequestResult> RequestPasswordResetAsync(PasswordResetRequestInputModel input, CancellationToken cancellationToken);
    Task<PasswordResetResult> ResetPasswordAsync(PasswordResetInputModel input, CancellationToken cancellationToken);
    Task<LoginResult> LoginAsync(LoginInputModel input, CancellationToken cancellationToken);
    Task<DashboardViewModel> GetDashboardAsync(string emailAddress, string name, CancellationToken cancellationToken);
    Task<PublicCreatorPageViewModel?> GetPublicCreatorPageAsync(string pageHandle, CancellationToken cancellationToken);
    Task<PublicVideoPageViewModel?> GetPublicVideoPageAsync(string pageHandle, string videoId, CancellationToken cancellationToken);
    Task<UserProfileUpdateResult> UpdateUserProfileAsync(string emailAddress, UserProfileUpdateInputModel input, CancellationToken cancellationToken);
    Task<DashboardVideoUploadPreparationResult> PrepareDashboardVideoUploadAsync(string emailAddress, DashboardVideoUploadInputModel input, CancellationToken cancellationToken);
    Task<DashboardVideoUploadResult> CompleteDashboardVideoUploadAsync(string emailAddress, DashboardVideoUploadCompleteInputModel input, CancellationToken cancellationToken);
    Task<VideoMetadataUpdateResult> UpdateVideoMetadataAsync(string emailAddress, string videoId, VideoMetadataUpdateInputModel input, CancellationToken cancellationToken);
    Task<VideoPublishUpdateResult> UpdateVideoPublishStatusAsync(string emailAddress, string videoId, VideoPublishUpdateInputModel input, CancellationToken cancellationToken);
    Task<VideoDeleteResult> DeleteVideoAsync(string emailAddress, string videoId, CancellationToken cancellationToken);
    Task<ThumbnailUploadPreparationResult> PrepareThumbnailUploadAsync(string emailAddress, string videoId, ThumbnailUploadPreparationInputModel input, CancellationToken cancellationToken);
    Task<ThumbnailUploadCompleteResult> CompleteThumbnailUploadAsync(string emailAddress, string videoId, ThumbnailUploadCompleteInputModel input, CancellationToken cancellationToken);
    Task<ProfileImageUploadPreparationResult> PrepareProfileImageUploadAsync(string emailAddress, ProfileImageUploadPreparationInputModel input, CancellationToken cancellationToken);
    Task<ProfileImageUploadCompleteResult> CompleteProfileImageUploadAsync(string emailAddress, ProfileImageUploadCompleteInputModel input, CancellationToken cancellationToken);
}
