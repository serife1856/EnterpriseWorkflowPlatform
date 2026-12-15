using System.ComponentModel.DataAnnotations;

namespace EnterpriseWorkflowPlatform.Models
{
    public class EmployeeTask
    {
        public int Id { get; set; }

        [Required(ErrorMessage = "Görev başlığı zorunludur.")]
        [MaxLength(150)]
        public string Title { get; set; } = string.Empty;

        [Required(ErrorMessage = "Görev açıklaması zorunludur.")]
        [MaxLength(2000)]
        public string Description { get; set; } = string.Empty;

        [MaxLength(50)]
        public string Status { get; set; } = "Bekliyor";

        [MaxLength(50)]
        public string Priority { get; set; } = "Normal";

        [Required]
        public string AssignedToUserId { get; set; } = string.Empty;

        public ApplicationUser? AssignedToUser { get; set; }

        public string? AssignedByUserId { get; set; }

        public DateTime? DueDate { get; set; }

        [MaxLength(5000)]
        public string? CompletionComment { get; set; }

        public DateTime? CompletedAt { get; set; }

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    }
}
