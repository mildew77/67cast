using System.ComponentModel.DataAnnotations;

namespace Seminar.Web.Models;

public sealed class HomePageViewModel
{
    public string Title { get; init; } = string.Empty;
    public string HeroText { get; init; } = string.Empty;
    public string Overview { get; init; } = string.Empty;
    public IReadOnlyList<string> Highlights { get; init; } = Array.Empty<string>();
}

public sealed class LatestPublicVideosViewModel
{
    public IReadOnlyList<PublicVideoSummaryViewModel> Videos { get; init; } = Array.Empty<PublicVideoSummaryViewModel>();
}

public sealed class PublicVideoSummaryViewModel
{
    public string VideoId { get; init; } = string.Empty;
    public string VideoName { get; init; } = string.Empty;
    public string CreatorName { get; init; } = string.Empty;
    public string PageHandle { get; init; } = string.Empty;
    public string DatePublished { get; init; } = string.Empty;
    public string ThumbnailUrl { get; init; } = string.Empty;
}

public sealed class RegistrationPageViewModel
{
    public string Title { get; init; } = string.Empty;
    public string Description { get; init; } = string.Empty;
    public string VerificationMessage { get; init; } = string.Empty;
    public SignupInputModel Input { get; set; } = new();
}

public sealed class LoginPageViewModel
{
    public string Title { get; init; } = string.Empty;
    public string Description { get; init; } = string.Empty;
    public LoginInputModel Input { get; set; } = new();
}

public sealed class DashboardViewModel
{
    public string Title { get; init; } = string.Empty;
    public string WelcomeMessage { get; init; } = string.Empty;
    public string Description { get; init; } = string.Empty;
    public UserInformationViewModel UserInformation { get; init; } = new();
    public VideoAssetViewModel Video { get; init; } = new();
    public IReadOnlyList<UploadedVideoViewModel> UploadedVideos { get; init; } = Array.Empty<UploadedVideoViewModel>();
}

public sealed class PublicCreatorPageViewModel
{
    public string Title { get; init; } = string.Empty;
    public string Description { get; init; } = string.Empty;
    public string PageHandle { get; init; } = string.Empty;
    public string CreatorName { get; init; } = string.Empty;
    public string ProfileImageUrl { get; init; } = string.Empty;
    public IReadOnlyList<UploadedVideoViewModel> Videos { get; init; } = Array.Empty<UploadedVideoViewModel>();
}

public sealed class PublicVideoPageViewModel
{
    public string Title { get; init; } = string.Empty;
    public string Description { get; init; } = string.Empty;
    public string PageHandle { get; init; } = string.Empty;
    public string CreatorName { get; init; } = string.Empty;
    public string ProfileImageUrl { get; init; } = string.Empty;
    public UploadedVideoViewModel Video { get; init; } = new();
    public string PlaybackUrl { get; init; } = string.Empty;
}

public sealed class UserInformationViewModel
{
    public string Name { get; init; } = string.Empty;
    public string EmailAddress { get; init; } = string.Empty;
    public string PhoneNumber { get; init; } = string.Empty;
    public string PageHandle { get; init; } = string.Empty;
    public string MarketingEmailAddress { get; init; } = string.Empty;
    public string MarketingPhoneNumber { get; init; } = string.Empty;
    public string ProfileImageUrl { get; init; } = string.Empty;
}

public sealed class VideoAssetViewModel
{
    public string Title { get; init; } = string.Empty;
    public string Description { get; init; } = string.Empty;
    public string DownloadUrl { get; init; } = string.Empty;
}

public sealed class NotFoundViewModel
{
    public string RequestedPath { get; init; } = string.Empty;
}

public sealed class AuthStateViewModel
{
    public bool IsAuthenticated { get; init; }
    public UserSession? User { get; init; }
}

public sealed class ApiErrorResponse
{
    public string ErrorMessage { get; init; } = string.Empty;
}

public sealed class SignupInputModel
{
    private const string PasswordPolicyMessage = "Password must include at least one letter, one number, and one special character.";

    [Required]
    [StringLength(120)]
    [Display(Name = "Name")]
    public string Name { get; set; } = string.Empty;

    [Required]
    [EmailAddress]
    [Display(Name = "Email")]
    public string EmailAddress { get; set; } = string.Empty;

    [Required]
    [Phone]
    [Display(Name = "Phone Number")]
    public string PhoneNumber { get; set; } = string.Empty;

    [Required]
    [DataType(DataType.Password)]
    [Display(Name = "Password")]
    [RegularExpression(@"^(?=.*[A-Za-z])(?=.*\d)(?=.*[^A-Za-z\d]).+$", ErrorMessage = PasswordPolicyMessage)]
    public string Password { get; set; } = string.Empty;

    [Required]
    [DataType(DataType.Password)]
    [Display(Name = "Confirm Password")]
    [Compare(nameof(Password), ErrorMessage = "Password and confirm password must match.")]
    public string ConfirmPassword { get; set; } = string.Empty;
}

public sealed class LoginInputModel
{
    [Required]
    [EmailAddress]
    [Display(Name = "Email")]
    public string EmailAddress { get; set; } = string.Empty;

    [Required]
    [DataType(DataType.Password)]
    [Display(Name = "Password")]
    public string Password { get; set; } = string.Empty;
}

public sealed class RegistrationResult
{
    public bool Success { get; init; }
    public string? ErrorMessage { get; init; }
    public bool RequiresVerification { get; init; }
    public string VerificationChannel { get; init; } = string.Empty;
    public string MaskedDestination { get; init; } = string.Empty;
}

public sealed class LoginResult
{
    public bool Success { get; init; }
    public string? ErrorMessage { get; init; }
    public UserSession? Session { get; init; }
}

public sealed class VerificationInputModel
{
    [Required]
    [EmailAddress]
    [Display(Name = "Email")]
    public string EmailAddress { get; set; } = string.Empty;

    [Required]
    [StringLength(6, MinimumLength = 6)]
    [Display(Name = "Verification Code")]
    public string VerificationCode { get; set; } = string.Empty;
}

public sealed class VerificationResult
{
    public bool Success { get; init; }
    public string? ErrorMessage { get; init; }
}

public sealed class PasswordResetRequestInputModel
{
    [Required]
    [EmailAddress]
    [Display(Name = "Email")]
    public string EmailAddress { get; set; } = string.Empty;
}

public sealed class PasswordResetInputModel
{
    private const string PasswordPolicyMessage = "Password must include at least one letter, one number, and one special character.";

    [Required]
    [EmailAddress]
    [Display(Name = "Email")]
    public string EmailAddress { get; set; } = string.Empty;

    [Required]
    [Display(Name = "Reset Token")]
    public string ResetToken { get; set; } = string.Empty;

    [Required]
    [DataType(DataType.Password)]
    [Display(Name = "Password")]
    [RegularExpression(@"^(?=.*[A-Za-z])(?=.*\d)(?=.*[^A-Za-z\d]).+$", ErrorMessage = PasswordPolicyMessage)]
    public string Password { get; set; } = string.Empty;

    [Required]
    [DataType(DataType.Password)]
    [Display(Name = "Confirm Password")]
    [Compare(nameof(Password), ErrorMessage = "Password and confirm password must match.")]
    public string ConfirmPassword { get; set; } = string.Empty;
}

public sealed class PasswordResetRequestResult
{
    public bool Success { get; init; }
    public string? ErrorMessage { get; init; }
    public string Message { get; init; } = string.Empty;
}

public sealed class PasswordResetResult
{
    public bool Success { get; init; }
    public string? ErrorMessage { get; init; }
    public string Message { get; init; } = string.Empty;
}

public sealed class UserProfileUpdateInputModel
{
    private const string PageHandlePattern = @"^$|^[a-z0-9](?:[a-z0-9_-]{1,28}[a-z0-9])?$";
    private const string PageHandleMessage = "Page handle must be 3-30 characters and use only lowercase letters, numbers, hyphens, or underscores.";

    [Required]
    [StringLength(120)]
    [Display(Name = "Name")]
    public string Name { get; set; } = string.Empty;

    [Required]
    [Phone]
    [Display(Name = "Phone Number")]
    public string PhoneNumber { get; set; } = string.Empty;

    [RegularExpression(PageHandlePattern, ErrorMessage = PageHandleMessage)]
    [Display(Name = "Page Handle")]
    public string PageHandle { get; set; } = string.Empty;

    [Required]
    [EmailAddress]
    [Display(Name = "Marketing Email")]
    public string MarketingEmailAddress { get; set; } = string.Empty;

    [Required]
    [Phone]
    [Display(Name = "Marketing Phone")]
    public string MarketingPhoneNumber { get; set; } = string.Empty;
}

public sealed class UserProfileUpdateResult
{
    public bool Success { get; init; }
    public string? ErrorMessage { get; init; }
    public UserInformationViewModel UserInformation { get; init; } = new();
}

public sealed class DashboardVideoUploadInputModel
{
    public string VideoName { get; init; } = string.Empty;
    public string FileName { get; init; } = string.Empty;
    public string ContentType { get; init; } = string.Empty;
    public string ThumbnailFileName { get; init; } = string.Empty;
    public string ThumbnailContentType { get; init; } = string.Empty;
    public Dictionary<string, object> Gateway { get; init; } = new();
}

public sealed class DashboardVideoUploadCompleteInputModel
{
    public string VideoName { get; init; } = string.Empty;
    public string FileName { get; init; } = string.Empty;
    public string ContentType { get; init; } = string.Empty;
    public string ObjectKey { get; init; } = string.Empty;
    public string ThumbnailObjectKey { get; init; } = string.Empty;
    public Dictionary<string, object> Gateway { get; init; } = new();
}

public sealed class DashboardVideoUploadResult
{
    public bool Success { get; init; }
    public string? ErrorMessage { get; init; }
    public string Message { get; init; } = string.Empty;
    public UploadedVideoViewModel UploadedVideo { get; init; } = new();
}

public sealed class DashboardVideoUploadPreparationResult
{
    public bool Success { get; init; }
    public string? ErrorMessage { get; init; }
    public string UploadUrl { get; init; } = string.Empty;
    public string ObjectKey { get; init; } = string.Empty;
    public string BucketName { get; init; } = string.Empty;
    public Dictionary<string, string> Headers { get; init; } = new();
    public string ThumbnailUploadUrl { get; init; } = string.Empty;
    public string ThumbnailObjectKey { get; init; } = string.Empty;
    public string ThumbnailBucketName { get; init; } = string.Empty;
    public Dictionary<string, string> ThumbnailHeaders { get; init; } = new();
}

public sealed class UploadedVideoViewModel
{
    public string VideoId { get; init; } = string.Empty;
    public string CaptionsVtt { get; init; } = string.Empty;
    public string CaptionsLanguage { get; init; } = "en";
    public string Transcript { get; init; } = string.Empty;
    public string AudioDescriptionUrl { get; init; } = string.Empty;
    public string VideoName { get; init; } = string.Empty;
    public string FileName { get; init; } = string.Empty;
    public string EmailAddress { get; init; } = string.Empty;
    public string DateUploaded { get; init; } = string.Empty;
    public string DatePublished { get; init; } = string.Empty;
    public bool IsPublished { get; init; }
    public Dictionary<string, object> Gateway { get; init; } = new();
    public string BucketName { get; init; } = string.Empty;
    public string ObjectKey { get; init; } = string.Empty;
    public string ThumbnailBucketName { get; init; } = string.Empty;
    public string ThumbnailObjectKey { get; init; } = string.Empty;
    public string ThumbnailUrl { get; init; } = string.Empty;
}

public sealed class VideoPublishUpdateInputModel
{
    public bool IsPublished { get; init; }
}

public sealed class VideoPublishUpdateResult
{
    public bool Success { get; init; }
    public string? ErrorMessage { get; init; }
    public UploadedVideoViewModel UploadedVideo { get; init; } = new();
}

public sealed class VideoDeleteResult
{
    public bool Success { get; init; }
    public string? ErrorMessage { get; init; }
    public string VideoId { get; init; } = string.Empty;
}

public sealed class VideoMetadataUpdateInputModel
{
    [Required]
    [StringLength(160)]
    [Display(Name = "Video Name")]
    public string VideoName { get; init; } = string.Empty;
    [StringLength(100000)]
    public string? CaptionsVtt { get; init; }
    [StringLength(35)]
    [RegularExpression(@"[a-zA-Z]{2,8}(-[a-zA-Z0-9]{1,8})*")]
    public string? CaptionsLanguage { get; init; }
    [StringLength(100000)]
    public string? Transcript { get; init; }
    [StringLength(2048)]
    [RegularExpression(@"https://[^\s]+", ErrorMessage = "Use an HTTPS URL for the audio-described video.")]
    public string? AudioDescriptionUrl { get; init; }

}

public sealed class VideoMetadataUpdateResult
{
    public bool Success { get; init; }
    public string? ErrorMessage { get; init; }
    public UploadedVideoViewModel UploadedVideo { get; init; } = new();
}

public sealed class ThumbnailUploadPreparationInputModel
{
    public string FileName { get; init; } = string.Empty;
    public string ContentType { get; init; } = string.Empty;
}

public sealed class ThumbnailUploadPreparationResult
{
    public bool Success { get; init; }
    public string? ErrorMessage { get; init; }
    public string UploadUrl { get; init; } = string.Empty;
    public string ThumbnailObjectKey { get; init; } = string.Empty;
    public string ThumbnailBucketName { get; init; } = string.Empty;
    public Dictionary<string, string> Headers { get; init; } = new();
}

public sealed class ThumbnailUploadCompleteInputModel
{
    public string ThumbnailObjectKey { get; init; } = string.Empty;
}

public sealed class ThumbnailUploadCompleteResult
{
    public bool Success { get; init; }
    public string? ErrorMessage { get; init; }
    public UploadedVideoViewModel UploadedVideo { get; init; } = new();
}

public sealed class ProfileImageUploadPreparationInputModel
{
    public string FileName { get; init; } = string.Empty;
    public string ContentType { get; init; } = string.Empty;
}

public sealed class ProfileImageUploadPreparationResult
{
    public bool Success { get; init; }
    public string? ErrorMessage { get; init; }
    public string UploadUrl { get; init; } = string.Empty;
    public string ProfileImageObjectKey { get; init; } = string.Empty;
    public string ProfileImageBucketName { get; init; } = string.Empty;
    public Dictionary<string, string> Headers { get; init; } = new();
}

public sealed class ProfileImageUploadCompleteInputModel
{
    public string ProfileImageObjectKey { get; init; } = string.Empty;
}

public sealed class ProfileImageUploadCompleteResult
{
    public bool Success { get; init; }
    public string? ErrorMessage { get; init; }
    public UserInformationViewModel UserInformation { get; init; } = new();
}

public sealed class UserSession
{
    public string EmailAddress { get; init; } = string.Empty;
    public string Name { get; init; } = string.Empty;
}
