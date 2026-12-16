using System.Text.Json;

namespace WorkshopOS.Infrastructure.Persistence.Json;

/// <summary>
/// Serialisation settings for the JSON columns (checklist, photos, estimate
/// lines, work order items): camelCase keys, Web defaults — matching how the
/// data is exchanged with the frontend.
/// </summary>
internal static class JsonPersistence
{
    public static readonly JsonSerializerOptions Options = new(JsonSerializerDefaults.Web);

    public static string Serialize<T>(T value) => JsonSerializer.Serialize(value, Options);

    public static List<T> DeserializeList<T>(string? json)
    {
        if (string.IsNullOrWhiteSpace(json))
        {
            return new List<T>();
        }

        return JsonSerializer.Deserialize<List<T>>(json, Options) ?? new List<T>();
    }
}
