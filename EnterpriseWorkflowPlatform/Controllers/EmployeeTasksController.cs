using EnterpriseWorkflowPlatform.Data;
using EnterpriseWorkflowPlatform.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.ComponentModel.DataAnnotations;
using System.Security.Claims;

namespace EnterpriseWorkflowPlatform.Controllers
{
    public class CreateEmployeeTaskRequest
    {
        [Required(ErrorMessage = "Görev başlığı zorunludur.")]
        [MaxLength(150)]
        public string Title { get; set; } = string.Empty;

        [Required(ErrorMessage = "Görev açıklaması zorunludur.")]
        [MaxLength(2000)]
        public string Description { get; set; } = string.Empty;

        [Required(ErrorMessage = "Görev atanacak personel seçilmelidir.")]
        public string AssignedToUserId { get; set; } = string.Empty;

        public string Priority { get; set; } = "Normal";

        public DateTime? DueDate { get; set; }
    }

    public class UpdateEmployeeTaskStatusRequest
    {
        [Required]
        public string Status { get; set; } = string.Empty;

        public string? CompletionComment { get; set; }
    }

    public class UpdateEmployeeTaskCommentRequest
    {
        public string? CompletionComment { get; set; }

        public bool MarkCompleted { get; set; } = true;
    }

    [ApiController]
    [Route("api/[controller]")]
    [Authorize]
    public class EmployeeTasksController : ControllerBase
    {
        private readonly AppDbContext _context;

        public EmployeeTasksController(AppDbContext context)
        {
            _context = context;
        }

        [HttpGet]
        public async Task<IActionResult> GetAll([FromQuery] string? assignedToUserId)
        {
            var currentUserId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (string.IsNullOrEmpty(currentUserId))
            {
                return Unauthorized();
            }

            var isAdminOrManager = User.IsInRole("Admin") || User.IsInRole("Manager");

            var query = _context.EmployeeTasks
                .AsNoTracking()
                .Include(t => t.AssignedToUser)
                    .ThenInclude(u => u!.Department)
                .AsQueryable();

            if (!isAdminOrManager)
            {
                query = query.Where(t => t.AssignedToUserId == currentUserId);
            }
            else if (!string.IsNullOrWhiteSpace(assignedToUserId))
            {
                query = query.Where(t => t.AssignedToUserId == assignedToUserId);
            }

            var tasks = await query
                .OrderByDescending(t => t.CreatedAt)
                .Select(t => new
                {
                    t.Id,
                    t.Title,
                    t.Description,
                    t.Status,
                    t.Priority,
                    t.AssignedToUserId,
                    AssignedToUserName = t.AssignedToUser != null
                        ? (t.AssignedToUser.FirstName + " " + t.AssignedToUser.LastName).Trim()
                        : "Bilinmeyen Personel",
                    AssignedToUserEmail = t.AssignedToUser != null ? t.AssignedToUser.Email : null,
                    AssignedToUserTitle = t.AssignedToUser != null ? t.AssignedToUser.Title : null,
                    AssignedToDepartment = t.AssignedToUser != null && t.AssignedToUser.Department != null
                        ? t.AssignedToUser.Department.Name
                        : null,
                    t.AssignedByUserId,
                    t.DueDate,
                    t.CompletionComment,
                    t.CompletedAt,
                    t.CreatedAt
                })
                .ToListAsync();

            return Ok(tasks);
        }

        [Authorize(Roles = "Admin,Manager")]
        [HttpPost]
        public async Task<IActionResult> Create([FromBody] CreateEmployeeTaskRequest request)
        {
            var currentUserId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (string.IsNullOrEmpty(currentUserId))
            {
                return Unauthorized();
            }

            var targetUser = await _context.Users
                .Include(u => u.Department)
                .FirstOrDefaultAsync(u => u.Id == request.AssignedToUserId);

            if (targetUser == null)
            {
                return BadRequest(new { message = "Görev atanacak personel bulunamadı." });
            }

            if (!targetUser.IsActive)
            {
                return BadRequest(new { message = "Erişimi kapatılmış (işten ayrılmış) personele görev atanamaz." });
            }

            var allowedPriorities = new[] { "Düşük", "Normal", "Yüksek", "Acil" };
            var priority = allowedPriorities.Contains(request.Priority) ? request.Priority : "Normal";

            var task = new EmployeeTask
            {
                Title = request.Title.Trim(),
                Description = request.Description.Trim(),
                AssignedToUserId = request.AssignedToUserId,
                AssignedByUserId = currentUserId,
                Priority = priority,
                Status = "Bekliyor",
                DueDate = request.DueDate.HasValue
                    ? DateTime.SpecifyKind(request.DueDate.Value, DateTimeKind.Utc)
                    : null,
                CreatedAt = DateTime.UtcNow
            };

            _context.EmployeeTasks.Add(task);
            await _context.SaveChangesAsync();

            return Ok(new
            {
                message = "Görev personele başarıyla atandı.",
                task.Id,
                task.Title,
                task.Description,
                task.Status,
                task.Priority,
                task.AssignedToUserId,
                AssignedToUserName = (targetUser.FirstName + " " + targetUser.LastName).Trim(),
                AssignedToUserEmail = targetUser.Email,
                AssignedToUserTitle = targetUser.Title,
                AssignedToDepartment = targetUser.Department?.Name,
                task.DueDate,
                task.CreatedAt
            });
        }

        [HttpPut("{id:int}/status")]
        public async Task<IActionResult> UpdateStatus(
            int id,
            [FromBody] UpdateEmployeeTaskStatusRequest request)
        {
            var allowedStatuses = new[] { "Bekliyor", "Devam Ediyor", "Tamamlandı" };
            if (string.IsNullOrWhiteSpace(request.Status) || !allowedStatuses.Contains(request.Status))
            {
                return BadRequest(new
                {
                    message = "Geçersiz görev durumu. İzin verilen değerler: Bekliyor, Devam Ediyor, Tamamlandı."
                });
            }

            var task = await _context.EmployeeTasks.FindAsync(id);
            if (task == null)
            {
                return NotFound(new { message = "Görev bulunamadı." });
            }

            var currentUserId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            var isAdminOrManager = User.IsInRole("Admin") || User.IsInRole("Manager");

            if (!isAdminOrManager && task.AssignedToUserId != currentUserId)
            {
                return Forbid();
            }

            task.Status = request.Status;
            if (!string.IsNullOrWhiteSpace(request.CompletionComment))
            {
                task.CompletionComment = request.CompletionComment.Trim();
            }

            if (request.Status == "Tamamlandı")
            {
                task.CompletedAt = DateTime.UtcNow;
            }

            await _context.SaveChangesAsync();

            return Ok(new
            {
                message = "Görev durumu güncellendi.",
                task.Id,
                task.Status,
                task.CompletionComment,
                task.CompletedAt
            });
        }

        [HttpPut("{id:int}/comment")]
        public async Task<IActionResult> UpdateComment(
            int id,
            [FromBody] UpdateEmployeeTaskCommentRequest request)
        {
            var task = await _context.EmployeeTasks.FindAsync(id);
            if (task == null)
            {
                return NotFound(new { message = "Görev bulunamadı." });
            }

            var currentUserId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            var isAdminOrManager = User.IsInRole("Admin") || User.IsInRole("Manager");

            if (!isAdminOrManager && task.AssignedToUserId != currentUserId)
            {
                return Forbid();
            }

            task.CompletionComment = string.IsNullOrWhiteSpace(request.CompletionComment)
                ? null
                : request.CompletionComment.Trim();

            if (request.MarkCompleted)
            {
                task.Status = "Tamamlandı";
                task.CompletedAt = DateTime.UtcNow;
            }

            await _context.SaveChangesAsync();

            return Ok(new
            {
                message = "Hizmet / iş tamamlama yorumu kaydedildi.",
                task.Id,
                task.Status,
                task.CompletionComment,
                task.CompletedAt
            });
        }

        [Authorize(Roles = "Admin,Manager")]
        [HttpDelete("{id:int}")]
        public async Task<IActionResult> Delete(int id)
        {
            var task = await _context.EmployeeTasks.FindAsync(id);
            if (task == null)
            {
                return NotFound(new { message = "Görev bulunamadı." });
            }

            _context.EmployeeTasks.Remove(task);
            await _context.SaveChangesAsync();

            return Ok(new { message = "Görev başarıyla silindi." });
        }
    }
}
