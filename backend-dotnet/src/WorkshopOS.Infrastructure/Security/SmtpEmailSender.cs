using System.Net;
using System.Net.Mail;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using WorkshopOS.Application.Common.Security;

namespace WorkshopOS.Infrastructure.Security;

/// <summary>
/// Sends e-mail through the SMTP server configured in the "Email" section.
/// When no host is configured (local development) the message is written to
/// the log instead, so one-time codes can still be read from the console.
/// </summary>
public sealed class SmtpEmailSender : IEmailSender
{
    private readonly IConfiguration _configuration;
    private readonly ILogger<SmtpEmailSender> _logger;

    public SmtpEmailSender(IConfiguration configuration, ILogger<SmtpEmailSender> logger)
    {
        _configuration = configuration;
        _logger = logger;
    }

    public async Task SendAsync(string toEmail, string subject, string body, CancellationToken cancellationToken = default)
    {
        var host = _configuration["Email:Host"];
        if (string.IsNullOrWhiteSpace(host))
        {
            _logger.LogWarning(
                "Email:Host is not configured - e-mail NOT sent. To: {To} | Subject: {Subject} | Body: {Body}",
                toEmail, subject, body);
            return;
        }

        var port = int.TryParse(_configuration["Email:Port"], out var configuredPort) ? configuredPort : 587;
        var enableSsl = !string.Equals(_configuration["Email:EnableSsl"], "false", StringComparison.OrdinalIgnoreCase);
        var user = _configuration["Email:User"];
        var password = _configuration["Email:Password"];
        var from = _configuration["Email:From"];
        if (string.IsNullOrWhiteSpace(from))
        {
            from = user;
        }

        if (string.IsNullOrWhiteSpace(from))
        {
            throw new InvalidOperationException("Email:From (or Email:User) must be configured to send e-mail.");
        }

        using var client = new SmtpClient(host, port) { EnableSsl = enableSsl };
        if (!string.IsNullOrWhiteSpace(user))
        {
            client.Credentials = new NetworkCredential(user, password);
        }

        using var message = new MailMessage(from, toEmail, subject, body);
        await client.SendMailAsync(message, cancellationToken);
    }
}
