using System.Text.Json;
using Seminar.Web.Models;

namespace Seminar.Web.Extensions;

public static class SessionExtensions
{
    private const string AuthenticatedUserKey = "authenticated-user";

    public static void SetAuthenticatedUser(this ISession session, UserSession sessionModel)
    {
        session.SetString(AuthenticatedUserKey, JsonSerializer.Serialize(sessionModel));
    }

    public static UserSession? GetAuthenticatedUser(this ISession session)
    {
        var payload = session.GetString(AuthenticatedUserKey);
        return payload is null ? null : JsonSerializer.Deserialize<UserSession>(payload);
    }
}
