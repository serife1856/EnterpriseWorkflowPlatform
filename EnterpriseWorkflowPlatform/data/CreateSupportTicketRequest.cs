
using System.ComponentModel.DataAnnotations;

namespace EnterpriseWorkflowPlatform.DTOs
{
    public class CreateSupportTicketRequest
    {
        [Required(ErrorMessage = "Başlık zorunludur.")]
        [StringLength(150, MinimumLength = 3,
            ErrorMessage = "Başlık 3 ile 150 karakter arasında olmalıdır.")]
        public string Title { get; set; } = string.Empty;

        [Required(ErrorMessage = "Açıklama zorunludur.")]
        [StringLength(2000, MinimumLength = 10,
            ErrorMessage = "Açıklama 10 ile 2000 karakter arasında olmalıdır.")]
        public string Description { get; set; } = string.Empty;
    }
}
