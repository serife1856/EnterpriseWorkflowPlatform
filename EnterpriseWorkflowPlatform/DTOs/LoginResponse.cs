
namespace EnterpriseWorkflowPlatform.DTOs
{
    public class LoginResponse
    {
        public string Id { get; set; } = string.Empty;
        public string Token { get; set; } = string.Empty;
        public string Email { get; set; } = string.Empty;
        public string FirstName { get; set; } = string.Empty;
        public string LastName { get; set; } = string.Empty;
        public string? Title { get; set; }
        public int? DepartmentId { get; set; }
        public decimal? Salary { get; set; }
        public int RemainingLeaveDays { get; set; }
        public string? WorkStartTime { get; set; }
        public DateTime? HireDate { get; set; }
        public bool IsActive { get; set; } = true;
        public string? ProfilePictureUrl { get; set; }
        public string? About { get; set; }
        public DateTime ExpiresAt { get; set; }
        public List<string> Roles { get; set; } = new();
    }
}
