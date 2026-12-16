using MediatR;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Application.Common.Models;
using WorkshopOS.Application.Reminders.DTOs;
using WorkshopOS.Application.Reminders.Mappings;
using WorkshopOS.Domain.Reminders;

namespace WorkshopOS.Application.Reminders.Queries;

public sealed record GetRemindersQuery(
    string? Search,
    string? Status,
    string? Type,
    int Page = 1,
    int PageSize = 100) : IRequest<PagedResult<ServiceReminderDto>>;

public sealed class GetRemindersQueryHandler : IRequestHandler<GetRemindersQuery, PagedResult<ServiceReminderDto>>
{
    private readonly IServiceReminderRepository _reminderRepository;

    public GetRemindersQueryHandler(IServiceReminderRepository reminderRepository)
    {
        _reminderRepository = reminderRepository;
    }

    public async Task<PagedResult<ServiceReminderDto>> Handle(GetRemindersQuery request, CancellationToken cancellationToken)
    {
        var (items, total) = await _reminderRepository.GetPagedAsync(
            request.Search,
            request.Status,
            request.Type,
            request.Page,
            request.PageSize,
            cancellationToken);

        var dtos = items.Select(r => r.ToDto()).ToList();
        return new PagedResult<ServiceReminderDto>(dtos, request.Page, request.PageSize, total);
    }
}

public sealed record GetReminderByIdQuery(string Id) : IRequest<ServiceReminderDto>;

public sealed class GetReminderByIdQueryHandler : IRequestHandler<GetReminderByIdQuery, ServiceReminderDto>
{
    private readonly IServiceReminderRepository _reminderRepository;

    public GetReminderByIdQueryHandler(IServiceReminderRepository reminderRepository)
    {
        _reminderRepository = reminderRepository;
    }

    public async Task<ServiceReminderDto> Handle(GetReminderByIdQuery request, CancellationToken cancellationToken)
    {
        var reminder = await _reminderRepository.GetByIdAsync(request.Id, cancellationToken)
            ?? throw new NotFoundException(nameof(ServiceReminder), request.Id);

        return reminder.ToDto();
    }
}

