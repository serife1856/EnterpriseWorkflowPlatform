
using System.ComponentModel.DataAnnotations;

namespace EnterpriseWorkflowPlatform.DTOs
{
    public class UpdateTicketStatusRequest
    {
        [Required(ErrorMessage = "Durum zorunludur.")]
        public string Status { get; set; } = string.Empty;
    }
}
