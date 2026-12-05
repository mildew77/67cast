using Microsoft.AspNetCore.Mvc;
using Seminar.Web.Extensions;
using Seminar.Web.Models;
using Seminar.Web.Services;

namespace Seminar.Web.Controllers;

[ApiController]
[Route("api")]
public sealed class SeminarApiController : ControllerBase
{
    private readonly ISeminarBackendGateway _backendGateway;

    public SeminarApiController(ISeminarBackendGateway backendGateway)
    {
        _backendGateway = backendGateway;
    }

    [HttpGet("public/videos/latest")]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public async Task<ActionResult<LatestPublicVideosViewModel>> GetLatestPublicVideos(CancellationToken cancellationToken)
        => Ok(await _backendGateway.GetLatestPublicVideosAsync(cancellationToken));

    [HttpGet("content/registration")]
    public async Task<ActionResult<RegistrationPageViewModel>> GetRegistrationPage(CancellationToken cancellationToken)
    {
        return Ok(await _backendGateway.GetRegistrationPageAsync(cancellationToken));
    }

    [HttpGet("content/login")]
    public async Task<ActionResult<LoginPageViewModel>> GetLoginPage(CancellationToken cancellationToken)
    {
        return Ok(await _backendGateway.GetLoginPageAsync(cancellationToken));
    }

    [HttpGet("public/{pageHandle}")]
    public async Task<ActionResult<PublicCreatorPageViewModel>> GetPublicCreatorPage(string pageHandle, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(pageHandle))
        {
            return BadRequest(new ApiErrorResponse { ErrorMessage = "A page handle is required." });
        }

        var page = await _backendGateway.GetPublicCreatorPageAsync(pageHandle, cancellationToken);
        if (page is null)
        {
            return NotFound(new ApiErrorResponse { ErrorMessage = "This page handle was not found." });
        }

        return Ok(page);
    }

    [HttpGet("public/{pageHandle}/videos/{videoId}")]
    public async Task<ActionResult<PublicVideoPageViewModel>> GetPublicVideoPage(string pageHandle, string videoId, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(pageHandle) || string.IsNullOrWhiteSpace(videoId))
        {
            return BadRequest(new ApiErrorResponse { ErrorMessage = "A page handle and video id are required." });
        }

        var page = await _backendGateway.GetPublicVideoPageAsync(pageHandle, videoId, cancellationToken);
        if (page is null)
        {
            return NotFound(new ApiErrorResponse { ErrorMessage = "This published video was not found." });
        }

        return Ok(page);
    }

    [HttpGet("dashboard")]
    public async Task<ActionResult<DashboardViewModel>> GetDashboard(CancellationToken cancellationToken)
    {
        var session = HttpContext.Session.GetAuthenticatedUser();
        if (session is null)
        {
            return Unauthorized(new ApiErrorResponse { ErrorMessage = "Please log in to view this page." });
        }

        return Ok(await _backendGateway.GetDashboardAsync(session.EmailAddress, session.Name, cancellationToken));
    }

    [HttpPut("dashboard/profile")]
    public async Task<ActionResult<UserProfileUpdateResult>> UpdateDashboardProfile([FromBody] UserProfileUpdateInputModel input, CancellationToken cancellationToken)
    {
        if (!ModelState.IsValid)
        {
            return ValidationProblem(ModelState);
        }

        var session = HttpContext.Session.GetAuthenticatedUser();
        if (session is null)
        {
            return Unauthorized(new ApiErrorResponse { ErrorMessage = "Please log in to update your profile." });
        }

        var result = await _backendGateway.UpdateUserProfileAsync(session.EmailAddress, input, cancellationToken);
        return result.Success ? Ok(result) : BadRequest(result);
    }

    [HttpPost("dashboard/profile-image/presign")]
    public async Task<ActionResult<ProfileImageUploadPreparationResult>> PrepareProfileImageUpload([FromBody] ProfileImageUploadPreparationInputModel input, CancellationToken cancellationToken)
    {
        var session = HttpContext.Session.GetAuthenticatedUser();
        if (session is null)
        {
            return Unauthorized(new ApiErrorResponse { ErrorMessage = "Please log in to update your profile image." });
        }

        if (string.IsNullOrWhiteSpace(input.FileName))
        {
            return BadRequest(new ApiErrorResponse { ErrorMessage = "Please choose an image file." });
        }

        if (string.IsNullOrWhiteSpace(input.ContentType) || !IsSupportedThumbnailContentType(input.ContentType))
        {
            return BadRequest(new ApiErrorResponse { ErrorMessage = "Only PNG, JPG, and JPEG images are supported." });
        }

        var result = await _backendGateway.PrepareProfileImageUploadAsync(session.EmailAddress, input, cancellationToken);
        return result.Success ? Ok(result) : BadRequest(result);
    }

    [HttpPut("dashboard/profile-image")]
    public async Task<ActionResult<ProfileImageUploadCompleteResult>> CompleteProfileImageUpload([FromBody] ProfileImageUploadCompleteInputModel input, CancellationToken cancellationToken)
    {
        var session = HttpContext.Session.GetAuthenticatedUser();
        if (session is null)
        {
            return Unauthorized(new ApiErrorResponse { ErrorMessage = "Please log in to update your profile image." });
        }

        if (string.IsNullOrWhiteSpace(input.ProfileImageObjectKey))
        {
            return BadRequest(new ApiErrorResponse { ErrorMessage = "Profile image upload information is incomplete." });
        }

        var result = await _backendGateway.CompleteProfileImageUploadAsync(session.EmailAddress, input, cancellationToken);
        return result.Success ? Ok(result) : BadRequest(result);
    }

    [HttpPost("dashboard/videos/presign")]
    public async Task<ActionResult<DashboardVideoUploadPreparationResult>> PrepareDashboardVideoUpload([FromBody] DashboardVideoUploadInputModel input, CancellationToken cancellationToken)
    {
        var session = HttpContext.Session.GetAuthenticatedUser();
        if (session is null)
        {
            return Unauthorized(new ApiErrorResponse { ErrorMessage = "Please log in to upload a video." });
        }

        if (string.IsNullOrWhiteSpace(input.FileName))
        {
            return BadRequest(new ApiErrorResponse { ErrorMessage = "Please choose a video file to upload." });
        }

        if (string.IsNullOrWhiteSpace(input.ContentType) || !input.ContentType.StartsWith("video/", StringComparison.OrdinalIgnoreCase))
        {
            return BadRequest(new ApiErrorResponse { ErrorMessage = "Only video uploads are supported." });
        }

        if (string.IsNullOrWhiteSpace(input.VideoName))
        {
            return BadRequest(new ApiErrorResponse { ErrorMessage = "Please add a video name." });
        }

        var result = await _backendGateway.PrepareDashboardVideoUploadAsync(session.EmailAddress, input, cancellationToken);
        return result.Success ? Ok(result) : BadRequest(result);
    }

    [HttpPost("dashboard/videos")]
    public async Task<ActionResult<DashboardVideoUploadResult>> CompleteDashboardVideoUpload([FromBody] DashboardVideoUploadCompleteInputModel input, CancellationToken cancellationToken)
    {
        var session = HttpContext.Session.GetAuthenticatedUser();
        if (session is null)
        {
            return Unauthorized(new ApiErrorResponse { ErrorMessage = "Please log in to upload a video." });
        }

        if (string.IsNullOrWhiteSpace(input.FileName) || string.IsNullOrWhiteSpace(input.ObjectKey))
        {
            return BadRequest(new ApiErrorResponse { ErrorMessage = "Video upload information is incomplete." });
        }

        if (string.IsNullOrWhiteSpace(input.VideoName))
        {
            return BadRequest(new ApiErrorResponse { ErrorMessage = "Please add a video name." });
        }

        var result = await _backendGateway.CompleteDashboardVideoUploadAsync(session.EmailAddress, input, cancellationToken);
        return result.Success ? Ok(result) : BadRequest(result);
    }

    [HttpPut("dashboard/videos/{videoId}/details")]
    public async Task<ActionResult<VideoMetadataUpdateResult>> UpdateVideoMetadata(string videoId, [FromBody] VideoMetadataUpdateInputModel input, CancellationToken cancellationToken)
    {
        var session = HttpContext.Session.GetAuthenticatedUser();
        if (session is null)
        {
            return Unauthorized(new ApiErrorResponse { ErrorMessage = "Please log in to update your videos." });
        }

        if (!ModelState.IsValid)
        {
            return ValidationProblem(ModelState);
        }

        var result = await _backendGateway.UpdateVideoMetadataAsync(session.EmailAddress, videoId, input, cancellationToken);
        return result.Success ? Ok(result) : BadRequest(result);
    }

    [HttpPut("dashboard/videos/{videoId}")]
    public async Task<ActionResult<VideoPublishUpdateResult>> UpdateVideoPublishStatus(string videoId, [FromBody] VideoPublishUpdateInputModel input, CancellationToken cancellationToken)
    {
        var session = HttpContext.Session.GetAuthenticatedUser();
        if (session is null)
        {
            return Unauthorized(new ApiErrorResponse { ErrorMessage = "Please log in to update your videos." });
        }

        if (string.IsNullOrWhiteSpace(videoId))
        {
            return BadRequest(new ApiErrorResponse { ErrorMessage = "A video id is required." });
        }

        var result = await _backendGateway.UpdateVideoPublishStatusAsync(session.EmailAddress, videoId, input, cancellationToken);
        return result.Success ? Ok(result) : BadRequest(result);
    }

    [HttpDelete("dashboard/videos/{videoId}")]
    public async Task<ActionResult<VideoDeleteResult>> DeleteVideo(string videoId, CancellationToken cancellationToken)
    {
        var session = HttpContext.Session.GetAuthenticatedUser();
        if (session is null)
        {
            return Unauthorized(new ApiErrorResponse { ErrorMessage = "Please log in to delete your videos." });
        }

        if (string.IsNullOrWhiteSpace(videoId))
        {
            return BadRequest(new ApiErrorResponse { ErrorMessage = "A video id is required." });
        }

        var result = await _backendGateway.DeleteVideoAsync(session.EmailAddress, videoId, cancellationToken);
        return result.Success ? Ok(result) : BadRequest(result);
    }

    [HttpPost("dashboard/videos/{videoId}/thumbnail/presign")]
    public async Task<ActionResult<ThumbnailUploadPreparationResult>> PrepareThumbnailUpload(string videoId, [FromBody] ThumbnailUploadPreparationInputModel input, CancellationToken cancellationToken)
    {
        var session = HttpContext.Session.GetAuthenticatedUser();
        if (session is null)
        {
            return Unauthorized(new ApiErrorResponse { ErrorMessage = "Please log in to update your thumbnail." });
        }

        if (string.IsNullOrWhiteSpace(videoId) || string.IsNullOrWhiteSpace(input.FileName))
        {
            return BadRequest(new ApiErrorResponse { ErrorMessage = "Thumbnail upload information is incomplete." });
        }

        if (string.IsNullOrWhiteSpace(input.ContentType) || !IsSupportedThumbnailContentType(input.ContentType))
        {
            return BadRequest(new ApiErrorResponse { ErrorMessage = "Only PNG, JPG, and JPEG thumbnails are supported." });
        }

        var result = await _backendGateway.PrepareThumbnailUploadAsync(session.EmailAddress, videoId, input, cancellationToken);
        return result.Success ? Ok(result) : BadRequest(result);
    }

    [HttpPut("dashboard/videos/{videoId}/thumbnail")]
    public async Task<ActionResult<ThumbnailUploadCompleteResult>> CompleteThumbnailUpload(string videoId, [FromBody] ThumbnailUploadCompleteInputModel input, CancellationToken cancellationToken)
    {
        var session = HttpContext.Session.GetAuthenticatedUser();
        if (session is null)
        {
            return Unauthorized(new ApiErrorResponse { ErrorMessage = "Please log in to update your thumbnail." });
        }

        if (string.IsNullOrWhiteSpace(videoId) || string.IsNullOrWhiteSpace(input.ThumbnailObjectKey))
        {
            return BadRequest(new ApiErrorResponse { ErrorMessage = "Thumbnail upload information is incomplete." });
        }

        var result = await _backendGateway.CompleteThumbnailUploadAsync(session.EmailAddress, videoId, input, cancellationToken);
        return result.Success ? Ok(result) : BadRequest(result);
    }

    [HttpPost("auth/register")]
    public async Task<ActionResult<RegistrationResult>> Register([FromBody] SignupInputModel input, CancellationToken cancellationToken)
    {
        if (!ModelState.IsValid)
        {
            return ValidationProblem(ModelState);
        }

        var result = await _backendGateway.RegisterUserAsync(input, cancellationToken);
        return result.Success ? Ok(result) : BadRequest(result);
    }

    [HttpPost("auth/verify")]
    public async Task<ActionResult<VerificationResult>> Verify([FromBody] VerificationInputModel input, CancellationToken cancellationToken)
    {
        if (!ModelState.IsValid)
        {
            return ValidationProblem(ModelState);
        }

        var result = await _backendGateway.VerifyUserAsync(input, cancellationToken);
        return result.Success ? Ok(result) : BadRequest(result);
    }

    [HttpPost("auth/password-reset/request")]
    public async Task<ActionResult<PasswordResetRequestResult>> RequestPasswordReset([FromBody] PasswordResetRequestInputModel input, CancellationToken cancellationToken)
    {
        if (!ModelState.IsValid)
        {
            return ValidationProblem(ModelState);
        }

        var result = await _backendGateway.RequestPasswordResetAsync(input, cancellationToken);
        return result.Success ? Ok(result) : BadRequest(result);
    }

    [HttpPost("auth/password-reset/complete")]
    public async Task<ActionResult<PasswordResetResult>> ResetPassword([FromBody] PasswordResetInputModel input, CancellationToken cancellationToken)
    {
        if (!ModelState.IsValid)
        {
            return ValidationProblem(ModelState);
        }

        var result = await _backendGateway.ResetPasswordAsync(input, cancellationToken);
        return result.Success ? Ok(result) : BadRequest(result);
    }

    [HttpPost("auth/login")]
    public async Task<ActionResult<LoginResult>> Login([FromBody] LoginInputModel input, CancellationToken cancellationToken)
    {
        if (!ModelState.IsValid)
        {
            return ValidationProblem(ModelState);
        }

        var result = await _backendGateway.LoginAsync(input, cancellationToken);
        if (!result.Success || result.Session is null)
        {
            return Unauthorized(result);
        }

        HttpContext.Session.SetAuthenticatedUser(result.Session);
        return Ok(result);
    }

    [HttpGet("auth/me")]
    public ActionResult<AuthStateViewModel> Me()
    {
        var session = HttpContext.Session.GetAuthenticatedUser();
        return Ok(new AuthStateViewModel
        {
            IsAuthenticated = session is not null,
            User = session
        });
    }

    [HttpPost("auth/logout")]
    public IActionResult Logout()
    {
        HttpContext.Session.Clear();
        return NoContent();
    }

    private static bool IsSupportedThumbnailContentType(string contentType)
        => string.Equals(contentType, "image/png", StringComparison.OrdinalIgnoreCase)
           || string.Equals(contentType, "image/jpeg", StringComparison.OrdinalIgnoreCase)
           || string.Equals(contentType, "image/jpg", StringComparison.OrdinalIgnoreCase);
}
