using System.ComponentModel.DataAnnotations;

namespace EnterpriseWorkflowPlatform.Models
{
    public class EmployeeMessage
    {
        public int Id { get; set; }

        [Required]
        public string SenderId { get; set; } = string.Empty;

        public ApplicationUser? Sender { get; set; }

        [Required]
        public string ReceiverId { get; set; } = string.Empty;

        public ApplicationUser? Receiver { get; set; }

        [MaxLength(150)]
        public string? Subject { get; set; }

        [Required(ErrorMessage = "Mesaj içeriği zorunludur.")]
        [MaxLength(4000)]
        public string Content { get; set; } = string.Empty;

        public bool IsRead { get; set; } = false;

        public DateTime? ReadAt { get; set; }

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    }
}
