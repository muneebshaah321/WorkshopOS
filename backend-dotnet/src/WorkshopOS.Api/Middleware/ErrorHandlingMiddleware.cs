using FluentValidation;
using Microsoft.AspNetCore.Mvc;
using System.Text.Json;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Domain.Common;

namespace WorkshopOS.Api.Middleware;

/// <summary>
/// Central error handling: maps known exceptions to RFC 7807 problem
/// responses and keeps unexpected failures as opaque HTTP 500s (details go
/// to the log, not to the client).
/// </summary>
public sealed class ErrorHandlingMiddleware
{
    private readonly RequestDelegate _next;
    private readonly ILogger<ErrorHandlingMiddleware> _logger;

    public ErrorHandlingMiddleware(RequestDelegate next, ILogger<ErrorHandlingMiddleware> logger)
    {
        _next = next;
        _logger = logger;
    }

    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await _next(context);
        }
        catch (Exception exception)
        {
            await HandleExceptionAsync(context, exception);
        }
    }

    private async Task HandleExceptionAsync(HttpContext context, Exception exception)
    {
        var (status, title, errors) = exception switch
        {
            ValidationException validation => (
                StatusCodes.Status400BadRequest,
                "One or more validation errors occurred.",
                validation.Errors
                    .Where(failure => !string.IsNullOrEmpty(failure.PropertyName))
                    .GroupBy(failure => failure.PropertyName)
                    .ToDictionary(
                        group => JsonNamingPolicy.CamelCase.ConvertName(group.Key),
                        group => group.Select(failure => failure.ErrorMessage).ToArray())),

            UnauthorizedException => (StatusCodes.Status401Unauthorized, "Authentication failed.", null),

            NotFoundException => (StatusCodes.Status404NotFound, "Resource not found.", null),

            ConflictException => (StatusCodes.Status409Conflict, "The request conflicts with existing data.", null),

            DomainException => (StatusCodes.Status422UnprocessableEntity, "A domain rule was violated.", null),

            _ => (StatusCodes.Status500InternalServerError, "An unexpected error occurred.", null),
        };

        if (status == StatusCodes.Status500InternalServerError)
        {
            _logger.LogError(exception, "Unhandled exception while processing {Method} {Path}",
                context.Request.Method, context.Request.Path);
        }
        else
        {
            _logger.LogWarning("Request {Method} {Path} rejected with {Status}: {Message}",
                context.Request.Method, context.Request.Path, status, exception.Message);
        }

        var problem = new ProblemDetails
        {
            Status = status,
            Title = title,
            Detail = status == StatusCodes.Status500InternalServerError
                ? "See the server logs for more details."
                : exception.Message,
            Instance = context.Request.Path,
        };

        problem.Extensions["traceId"] = context.TraceIdentifier;

        if (errors is not null)
        {
            problem.Extensions["errors"] = errors;
        }

        context.Response.StatusCode = status;
        context.Response.ContentType = "application/problem+json";

        await context.Response.WriteAsJsonAsync(problem);
    }
}
