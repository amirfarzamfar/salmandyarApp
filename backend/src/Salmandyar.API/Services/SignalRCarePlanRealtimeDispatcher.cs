using Microsoft.AspNetCore.SignalR;
using Salmandyar.API.Hubs;
using Salmandyar.Application.Services.CarePlans;

namespace Salmandyar.API.Services;

/// <summary>ارسال رویدادهای RealTime برنامه مراقبتی به گروه بیمار از طریق <see cref="ServiceHub"/>.</summary>
public class SignalRCarePlanRealtimeDispatcher : ICarePlanRealtimeDispatcher
{
    private readonly IHubContext<ServiceHub> _hubContext;

    public SignalRCarePlanRealtimeDispatcher(IHubContext<ServiceHub> hubContext)
    {
        _hubContext = hubContext;
    }

    public Task NotifyCareTaskUpdateAsync(
        int patientId,
        long? occurrenceId = null,
        string? status = null,
        string? message = null,
        string? link = null) =>
        _hubContext.Clients.Group($"Patient_{patientId}").SendAsync("ReceiveCareTaskUpdate", new
        {
            patientId,
            occurrenceId,
            status,
            message,
            link
        });

    public Task NotifyPlanChangedAsync(int patientId, int carePlanId, string? message = null, string? link = null) =>
        _hubContext.Clients.Group($"Patient_{patientId}").SendAsync("ReceiveCarePlanUpdate", new
        {
            patientId,
            carePlanId,
            message,
            link
        });
}
