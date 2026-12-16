using WorkshopOS.Domain.Clients;
using WorkshopOS.Domain.Common;

namespace WorkshopOS.Domain.Inspections;

/// <summary>
/// One line of an inspection checklist (part of the Inspection aggregate,
/// persisted as a JSON column). Mirrors the UI's checklist grid: catalogue
/// label, category, per-item result and optional notes.
/// </summary>
public sealed class InspectionChecklistItem
{
    public const int LabelMaxLength = 150;
    public const int CategoryMaxLength = 100;
    public const int NotesMaxLength = 500;

    public string Label { get; private set; } = default!;
    public string Category { get; private set; } = default!;
    public ChecklistItemStatus Status { get; private set; }
    public string? Notes { get; private set; }

    private InspectionChecklistItem()
    {
        // Required by serialisers / EF materialisation.
    }

    public InspectionChecklistItem(string label, string? category, ChecklistItemStatus status, string? notes)
    {
        Label = Guard.NotNullOrWhiteSpace(label, "Checklist item label", LabelMaxLength);
        Category = Guard.Optional(category, CategoryMaxLength) ?? "General";
        Status = status;
        Notes = Guard.Optional(notes, NotesMaxLength);
    }

    public bool IsFailed => Status == ChecklistItemStatus.Fail;

    public bool NeedsAttention => Status == ChecklistItemStatus.Attention;

    public bool IsAssessed => Status is ChecklistItemStatus.Pass or ChecklistItemStatus.Attention or ChecklistItemStatus.Fail;
}
