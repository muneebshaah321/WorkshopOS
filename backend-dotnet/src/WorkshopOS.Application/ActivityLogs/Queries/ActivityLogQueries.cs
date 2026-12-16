using MediatR;
using WorkshopOS.Application.ActivityLogs.DTOs;
using WorkshopOS.Application.Common.Models;
using WorkshopOS.Domain.ActivityLogs;

namespace WorkshopOS.Application.ActivityLogs.Queries;

public sealed record GetActivityLogsQuery(
    string? Search,
    int Page = 1,
    int PageSize = 100) : IRequest<PagedResult<ActivityLogDto>>;

public sealed class GetActivityLogsQueryHandler : IRequestHandler<GetActivityLogsQuery, PagedResult<ActivityLogDto>>
{
    private readonly IActivityLogRepository _activityLogRepository;

    public GetActivityLogsQueryHandler(IActivityLogRepository activityLogRepository)
    {
        _activityLogRepository = activityLogRepository;
    }

    public async Task<PagedResult<ActivityLogDto>> Handle(GetActivityLogsQuery request, CancellationToken cancellationToken)
    {
        var (items, total) = await _activityLogRepository.GetPagedAsync(request.Search, request.Page, request.PageSize, cancellationToken);
        var dtos = items.Select(l => new ActivityLogDto(l.Id, l.Id, l.User, l.Action, l.Details, l.Ip, l.CreatedAtUtc)).ToList();
        return new PagedResult<ActivityLogDto>(dtos, request.Page, request.PageSize, total);
    }
}

