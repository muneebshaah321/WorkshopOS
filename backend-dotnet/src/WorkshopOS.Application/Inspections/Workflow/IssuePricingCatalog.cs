using WorkshopOS.Domain.Inspections;

namespace WorkshopOS.Application.Inspections.Workflow;

/// <summary>
/// Workshop pricing catalog mapping failed / attention checklist items to
/// priced corrective services and parts (ported verbatim from the frontend's
/// ISSUE_PRICING map — prices are workshop estimates the service advisor can
/// adjust before sending the quote to the customer).
/// </summary>
internal static class IssuePricingCatalog
{
    internal sealed record PartLine(string Description, decimal UnitPrice);

    internal sealed record IssuePrice(string Service, decimal ServicePrice, IReadOnlyList<PartLine>? Parts = null);

    private static readonly Dictionary<string, IssuePrice> Pricing = new(StringComparer.Ordinal)
    {
        /* Engine & Fluids */
        ["engine oil level & condition"] = new("Engine oil & filter change", 89m, new[] { new PartLine("Full synthetic motor oil 5W-30 (5 QT)", 49.99m), new PartLine("Oil filter (OEM)", 12.5m) }),
        ["oil leaks"] = new("Diagnose & repair oil leak (gasket / seal)", 180m, new[] { new PartLine("Valve cover gasket set", 38m) }),
        ["coolant level & condition"] = new("Cooling system flush & refill", 110m, new[] { new PartLine("OEM coolant (2 gal)", 32m) }),
        ["brake fluid level & condition"] = new("Brake fluid flush & bleed", 95m, new[] { new PartLine("DOT 4 brake fluid (1 L)", 14m) }),
        ["transmission fluid"] = new("Transmission fluid & filter service", 160m, new[] { new PartLine("ATF fluid (4 QT)", 48m) }),
        ["power steering fluid"] = new("Power steering fluid exchange", 85m, new[] { new PartLine("Power steering fluid (1 QT)", 12m) }),
        ["air filter"] = new("Engine air filter replacement", 25m, new[] { new PartLine("Engine air filter (OEM)", 22m) }),
        ["cabin filter"] = new("Cabin air filter replacement", 25m, new[] { new PartLine("Cabin air filter (activated charcoal)", 24m) }),
        ["drive belts & hoses"] = new("Serpentine belt replacement & hose inspection", 95m, new[] { new PartLine("Serpentine belt", 35m) }),
        /* Brakes, Steering & Suspension */
        ["front brake pads"] = new("Front brake pads replacement", 120m, new[] { new PartLine("Ceramic brake pads (front set)", 85m) }),
        ["rear brake pads"] = new("Rear brake pads replacement", 110m, new[] { new PartLine("Ceramic brake pads (rear set)", 75m) }),
        ["brake discs / drums"] = new("Brake disc / drum replacement", 140m, new[] { new PartLine("Vented brake rotor (each)", 110m) }),
        ["parking brake"] = new("Parking brake adjustment & repair", 90m),
        ["brake lines & hoses"] = new("Brake line / hose replacement & system bleed", 150m, new[] { new PartLine("Brake hose (per side)", 28m) }),
        ["steering linkage & rack"] = new("Steering linkage inspection & repair", 160m, new[] { new PartLine("Tie rod end", 45m) }),
        ["shock absorbers / struts"] = new("Shock / strut replacement", 150m, new[] { new PartLine("Gas shock absorber (each)", 95m) }),
        ["cv joints & boots"] = new("CV joint / boot replacement", 185m, new[] { new PartLine("CV axle assembly", 120m) }),
        /* Tires & Wheels */
        ["front tires tread & pressure"] = new("Front tire replacement, mount & balance", 60m, new[] { new PartLine("All-season tire (each)", 125m) }),
        ["rear tires tread & pressure"] = new("Rear tire replacement, mount & balance", 60m, new[] { new PartLine("All-season tire (each)", 125m) }),
        ["tire age & sidewall condition"] = new("Tire replacement & road-force balance", 60m, new[] { new PartLine("Tire (each)", 125m) }),
        ["spare tire & jack"] = new("Spare tire / jack kit service", 40m, new[] { new PartLine("Compact spare tire", 110m) }),
        ["wheel bearings"] = new("Wheel bearing replacement", 170m, new[] { new PartLine("Wheel bearing & hub assembly", 105m) }),
        ["wheel alignment"] = new("4-wheel laser alignment", 99m),
        /* Electrical & Battery */
        ["battery health & terminals"] = new("Battery replacement & terminal service", 35m, new[] { new PartLine("AGM battery 70Ah", 165m) }),
        ["alternator charging output"] = new("Alternator replacement", 195m, new[] { new PartLine("Alternator (OEM remanufactured)", 285m) }),
        ["starter motor"] = new("Starter motor replacement", 160m, new[] { new PartLine("Starter motor (remanufactured)", 195m) }),
        ["horn"] = new("Horn diagnosis & repair", 55m, new[] { new PartLine("Horn assembly", 35m) }),
        ["wiper blades & washer"] = new("Wiper blade replacement & washer system check", 20m, new[] { new PartLine("Wiper blade pair", 32m) }),
        ["power windows & locks"] = new("Power window / lock actuator repair", 130m, new[] { new PartLine("Door lock actuator", 68m) }),
        ["dashboard warning lights"] = new("Full system diagnostic scan & fault clearing", 110m),
        /* Lights & Visibility */
        ["headlights (low / high beam)"] = new("Headlight bulb replacement & beam aim", 30m, new[] { new PartLine("Headlight bulb (pair)", 40m) }),
        ["brake lights"] = new("Brake light bulb replacement", 25m, new[] { new PartLine("Brake light bulb", 12m) }),
        ["turn signals"] = new("Turn signal bulb / relay replacement", 30m, new[] { new PartLine("Turn signal bulb", 12m) }),
        ["fog lights"] = new("Fog light repair", 45m, new[] { new PartLine("Fog light assembly", 75m) }),
        ["interior lights"] = new("Interior light bulb replacement", 25m, new[] { new PartLine("Interior bulb kit", 15m) }),
        ["windshield glass & mirrors"] = new("Windshield / mirror glass replacement", 120m, new[] { new PartLine("Mirror glass (per side)", 55m) }),
        /* Undercarriage & Exhaust */
        ["exhaust pipes & muffler"] = new("Exhaust / muffler replacement", 150m, new[] { new PartLine("Muffler assembly", 185m) }),
        ["exhaust mounts & hangers"] = new("Exhaust mount & hanger replacement", 70m, new[] { new PartLine("Rubber exhaust hanger kit", 22m) }),
        ["fuel lines & tank"] = new("Fuel line / tank inspection & repair", 190m, new[] { new PartLine("Fuel line section", 40m) }),
        ["driveshaft / axles"] = new("Driveshaft / axle service", 200m, new[] { new PartLine("Axle assembly", 175m) }),
        ["frame & underbody rust"] = new("Underbody rust treatment & underseal", 220m, new[] { new PartLine("Rust converter & underseal kit", 65m) }),
        /* Safety & Body */
        ["seatbelts"] = new("Seatbelt retractor repair", 110m, new[] { new PartLine("Seatbelt assembly (per seat)", 95m) }),
        ["airbag indicator"] = new("SRS airbag system diagnostics", 120m),
        ["body panels & paint damage"] = new("Body panel repair & paint refinishing", 240m),
        ["bumpers & trim"] = new("Bumper / trim repair", 160m),
        ["license plates & lighting"] = new("License plate light replacement", 20m, new[] { new PartLine("License plate lamp", 10m) }),
        ["safety triangle / first-aid kit"] = new("Safety equipment restock", 15m, new[] { new PartLine("Warning triangle & first-aid kit", 35m) }),
    };

    private const decimal DefaultServicePrice = 95m;

    /// <summary>
    /// Builds the estimate lines for an inspection: one priced service line
    /// (plus its catalogued parts) per failed / attention checklist item.
    /// Mirrors the frontend's issueLinesFromChecklist().
    /// </summary>
    public static IReadOnlyList<EstimateLineInput> BuildLines(IReadOnlyList<InspectionChecklistItem> checklist)
    {
        var lines = new List<EstimateLineInput>();

        foreach (var item in checklist)
        {
            if (item.Status is not (ChecklistItemStatus.Fail or ChecklistItemStatus.Attention))
            {
                continue;
            }

            var key = item.Label.Trim().ToLowerInvariant();
            var hit = Pricing.GetValueOrDefault(key);
            var prefix = item.Status == ChecklistItemStatus.Fail ? "Required" : "Recommended";
            var service = hit?.Service ?? $"Corrective service — {item.Label}";
            var description = item.Notes is { Length: > 0 } ? $"{prefix}: {service} ({item.Notes})" : $"{prefix}: {service}";
            var servicePrice = hit?.ServicePrice ?? DefaultServicePrice;

            lines.Add(new EstimateLineInput(description, 1m, servicePrice, "service", item.Label, item.Status.ToCode()));

            if (hit?.Parts is not null)
            {
                lines.AddRange(hit.Parts.Select(part =>
                    new EstimateLineInput(part.Description, 1m, part.UnitPrice, "part", item.Label, item.Status.ToCode())));
            }
        }

        return lines;
    }
}

/// <summary>Raw line definition produced by the catalog before domain validation.</summary>
internal sealed record EstimateLineInput(string Description, decimal Quantity, decimal UnitPrice, string Kind, string? SourceItem, string? Severity);
