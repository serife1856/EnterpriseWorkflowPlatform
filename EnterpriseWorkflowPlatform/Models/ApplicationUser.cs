
using Microsoft.AspNetCore.Identity;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace EnterpriseWorkflowPlatform.Models
{
    public class ApplicationUser : IdentityUser
    {
        [Required]
        [MaxLength(50)]
        public string FirstName { get; set; } = string.Empty;

        [Required]
        [MaxLength(50)]
        public string LastName { get; set; } = string.Empty;

        [MaxLength(100)]
        public string? Title { get; set; }

        public int? DepartmentId { get; set; }

        public Department? Department { get; set; }

        [Column(TypeName = "numeric(18,2)")]
        public decimal? Salary { get; set; }

        public int RemainingLeaveDays { get; set; } = 14;

        [MaxLength(50)]
        public string? WorkStartTime { get; set; } = "09:00";

        public DateTime? HireDate { get; set; }

        public bool IsActive { get; set; } = true;

        public string? ProfilePictureUrl { get; set; }

        [MaxLength(1000)]
        public string? About { get; set; }
    }
}
