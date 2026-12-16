using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using WorkshopOS.Domain.VehicleExits;

namespace WorkshopOS.Infrastructure.Persistence.Configurations;

internal sealed class VehicleExitConfiguration : IEntityTypeConfiguration<VehicleExit>
{
    public void Configure(EntityTypeBuilder<VehicleExit> builder)
    {
        builder.ToTable("vehicle_exits");

        builder.HasKey(e => e.Id);
        builder.Property(e => e.Id)
            .HasMaxLength(VehicleExit.IdMaxLength)
            .ValueGeneratedNever();

        builder.Property(e => e.GatePassNumber)
            .HasMaxLength(VehicleExit.GatePassNumberMaxLength)
            .IsRequired();

        builder.Property(e => e.ClientId)
            .HasMaxLength(VehicleExit.ClientIdMaxLength)
            .IsRequired();

        builder.Property(e => e.ClientName)
            .HasMaxLength(150);

        builder.Property(e => e.VehicleId)
            .HasMaxLength(VehicleExit.VehicleIdMaxLength)
            .IsRequired();

        builder.Property(e => e.VehicleName)
            .HasMaxLength(150);

        builder.Property(e => e.Status)
            .HasMaxLength(VehicleExit.StatusMaxLength)
            .IsRequired();

        builder.Property(e => e.RepairsCompleted).HasDefaultValue(false);
        builder.Property(e => e.FinalInspectionDone).HasDefaultValue(false);
        builder.Property(e => e.CustomerApproval).HasDefaultValue(false);
        builder.Property(e => e.InvoiceSettled).HasDefaultValue(false);
        builder.Property(e => e.DocumentsReady).HasDefaultValue(false);
        builder.Property(e => e.ReplacedPartsReturned).HasDefaultValue(false);
        builder.Property(e => e.ProblemsReported).HasDefaultValue(false);
        builder.Property(e => e.RepairSummaryShared).HasDefaultValue(false);
        builder.Property(e => e.WarrantyExplained).HasDefaultValue(false);
        builder.Property(e => e.CustomerHandoverConfirmed).HasDefaultValue(false);

        builder.Property(e => e.RepairSummary).HasMaxLength(2000);
        builder.Property(e => e.ReportedProblems).HasMaxLength(2000);
        builder.Property(e => e.WarrantyNotes).HasMaxLength(2000);
        builder.Property(e => e.HandoverNotes).HasMaxLength(2000);
        builder.Property(e => e.Notes).HasMaxLength(2000);

        builder.Property(e => e.ExitDate).IsRequired();
        builder.Property(e => e.DeliveredAt);

        builder.Property(e => e.IsDemo).HasDefaultValue(false);
        builder.Property(e => e.CreatedAtUtc).IsRequired();
        builder.Property(e => e.UpdatedAtUtc);

        builder.HasIndex(e => e.GatePassNumber).IsUnique();
        builder.HasIndex(e => e.ClientId);
        builder.HasIndex(e => e.VehicleId);
        builder.HasIndex(e => e.Status);
    }
}

