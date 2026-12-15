
using System.ComponentModel.DataAnnotations;

namespace EnterpriseWorkflowPlatform.Models
{
    public class SupportTicket
    {
        public int Id { get; set; }

        [Required(ErrorMessage = "Başlık zorunludur.")]
        [StringLength(150, MinimumLength = 3,
            ErrorMessage = "Başlık 3 ile 150 karakter arasında olmalıdır.")]
        public string Title { get; set; } = string.Empty;

        [Required(ErrorMessage = "Açıklama zorunludur.")]
        [StringLength(2000, MinimumLength = 10,
            ErrorMessage = "Açıklama 10 ile 2000 karakter arasında olmalıdır.")]
        public string Description { get; set; } = string.Empty;

        public string Status { get; set; } = "Açık";

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        // Talebi oluşturan kullanıcının Identity ID'si
        public string? CreatedByUserId { get; set; }

        [MaxLength(5000)]
        public string? CompletionComment { get; set; }

        public DateTime? CompletedAt { get; set; }
    }
}
