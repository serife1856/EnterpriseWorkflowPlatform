using EnterpriseWorkflowPlatform.Data;
using EnterpriseWorkflowPlatform.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.ComponentModel.DataAnnotations;
using System.Security.Claims;

namespace EnterpriseWorkflowPlatform.Controllers
{
    public class SendMessageRequest
    {
        [Required(ErrorMessage = "Mesaj gönderilecek personel seçilmelidir.")]
        public string ReceiverId { get; set; } = string.Empty;

        [MaxLength(150)]
        public string? Subject { get; set; }

        [Required(ErrorMessage = "Mesaj içeriği boş olamaz.")]
        [MaxLength(4000)]
        public string Content { get; set; } = string.Empty;
    }

    [ApiController]
    [Route("api/[controller]")]
    [Authorize]
    public class MessagesController : ControllerBase
    {
        private readonly AppDbContext _context;

        public MessagesController(AppDbContext context)
        {
            _context = context;
        }

        // Mesaj gönderilebilecek aktif personelleri listele
        [HttpGet("recipients")]
        public async Task<IActionResult> GetRecipients()
        {
            var currentUserId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (string.IsNullOrEmpty(currentUserId))
            {
                return Unauthorized();
            }

            var recipients = await _context.Users
                .AsNoTracking()
                .Include(u => u.Department)
                .Where(u => u.IsActive && u.Id != currentUserId)
                .OrderBy(u => u.FirstName)
                .ThenBy(u => u.LastName)
                .Select(u => new
                {
                    u.Id,
                    u.FirstName,
                    u.LastName,
                    u.Email,
                    u.Title,
                    u.DepartmentId,
                    DepartmentName = u.Department != null ? u.Department.Name : null,
                    u.ProfilePictureUrl
                })
                .ToListAsync();

            return Ok(recipients);
        }

        // Okunmamış gelen mesaj sayısını döndür
        [HttpGet("unread-count")]
        public async Task<IActionResult> GetUnreadCount()
        {
            var currentUserId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (string.IsNullOrEmpty(currentUserId))
            {
                return Unauthorized();
            }

            var count = await _context.EmployeeMessages
                .AsNoTracking()
                .CountAsync(m => m.ReceiverId == currentUserId && !m.IsRead);

            return Ok(new { unreadCount = count });
        }

        // Kullanıcının gelen ve gönderilen tüm mesajlarını listele
        [HttpGet]
        public async Task<IActionResult> GetMyMessages()
        {
            var currentUserId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (string.IsNullOrEmpty(currentUserId))
            {
                return Unauthorized();
            }

            var messages = await _context.EmployeeMessages
                .AsNoTracking()
                .Include(m => m.Sender)
                    .ThenInclude(u => u!.Department)
                .Include(m => m.Receiver)
                    .ThenInclude(u => u!.Department)
                .Where(m => m.SenderId == currentUserId || m.ReceiverId == currentUserId)
                .OrderByDescending(m => m.CreatedAt)
                .Select(m => new
                {
                    m.Id,
                    m.SenderId,
                    SenderName = m.Sender != null
                        ? (m.Sender.FirstName + " " + m.Sender.LastName).Trim()
                        : "Bilinmeyen Personel",
                    SenderEmail = m.Sender != null ? m.Sender.Email : null,
                    SenderTitle = m.Sender != null ? m.Sender.Title : null,
                    SenderDepartment = m.Sender != null && m.Sender.Department != null
                        ? m.Sender.Department.Name
                        : null,
                    SenderPhoto = m.Sender != null ? m.Sender.ProfilePictureUrl : null,
                    m.ReceiverId,
                    ReceiverName = m.Receiver != null
                        ? (m.Receiver.FirstName + " " + m.Receiver.LastName).Trim()
                        : "Bilinmeyen Personel",
                    ReceiverEmail = m.Receiver != null ? m.Receiver.Email : null,
                    ReceiverTitle = m.Receiver != null ? m.Receiver.Title : null,
                    ReceiverDepartment = m.Receiver != null && m.Receiver.Department != null
                        ? m.Receiver.Department.Name
                        : null,
                    ReceiverPhoto = m.Receiver != null ? m.Receiver.ProfilePictureUrl : null,
                    m.Subject,
                    m.Content,
                    m.IsRead,
                    m.ReadAt,
                    m.CreatedAt,
                    IsIncoming = m.ReceiverId == currentUserId
                })
                .ToListAsync();

            return Ok(messages);
        }

        // Seçilen personele yeni mesaj gönder
        [HttpPost]
        public async Task<IActionResult> SendMessage([FromBody] SendMessageRequest request)
        {
            var currentUserId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (string.IsNullOrEmpty(currentUserId))
            {
                return Unauthorized();
            }

            if (string.IsNullOrWhiteSpace(request.ReceiverId))
            {
                return BadRequest(new { message = "Lütfen mesaj gönderilecek personeli seçin." });
            }

            if (request.ReceiverId == currentUserId)
            {
                return BadRequest(new { message = "Kendinize mesaj gönderemezsiniz." });
            }

            var receiver = await _context.Users
                .Include(u => u.Department)
                .FirstOrDefaultAsync(u => u.Id == request.ReceiverId);

            if (receiver == null || !receiver.IsActive)
            {
                return BadRequest(new { message = "Alıcı personel bulunamadı veya aktif değil." });
            }

            var content = request.Content?.Trim();
            if (string.IsNullOrWhiteSpace(content))
            {
                return BadRequest(new { message = "Mesaj içeriği boş olamaz." });
            }

            var message = new EmployeeMessage
            {
                SenderId = currentUserId,
                ReceiverId = receiver.Id,
                Subject = string.IsNullOrWhiteSpace(request.Subject)
                    ? "Kurum İçi Mesaj"
                    : request.Subject.Trim(),
                Content = content,
                IsRead = false,
                CreatedAt = DateTime.UtcNow
            };

            _context.EmployeeMessages.Add(message);
            await _context.SaveChangesAsync();

            return Ok(new
            {
                message = "Mesajınız başarıyla gönderildi.",
                message.Id,
                message.SenderId,
                message.ReceiverId,
                ReceiverName = (receiver.FirstName + " " + receiver.LastName).Trim(),
                message.Subject,
                message.Content,
                message.IsRead,
                message.CreatedAt
            });
        }

        // Gelen mesajı okundu olarak işaretle
        [HttpPut("{id:int}/read")]
        public async Task<IActionResult> MarkAsRead(int id)
        {
            var currentUserId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (string.IsNullOrEmpty(currentUserId))
            {
                return Unauthorized();
            }

            var msg = await _context.EmployeeMessages.FindAsync(id);
            if (msg == null)
            {
                return NotFound(new { message = "Mesaj bulunamadı." });
            }

            if (msg.ReceiverId != currentUserId)
            {
                return Forbid();
            }

            if (!msg.IsRead)
            {
                msg.IsRead = true;
                msg.ReadAt = DateTime.UtcNow;
                await _context.SaveChangesAsync();
            }

            return Ok(new
            {
                message = "Mesaj okundu olarak işaretlendi.",
                msg.Id,
                msg.IsRead,
                msg.ReadAt
            });
        }

        // Tüm gelen mesajları okundu olarak işaretle
        [HttpPut("read-all")]
        public async Task<IActionResult> MarkAllAsRead()
        {
            var currentUserId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (string.IsNullOrEmpty(currentUserId))
            {
                return Unauthorized();
            }

            var unreadMessages = await _context.EmployeeMessages
                .Where(m => m.ReceiverId == currentUserId && !m.IsRead)
                .ToListAsync();

            var now = DateTime.UtcNow;
            foreach (var msg in unreadMessages)
            {
                msg.IsRead = true;
                msg.ReadAt = now;
            }

            await _context.SaveChangesAsync();

            return Ok(new
            {
                message = "Tüm gelen mesajlar okundu olarak işaretlendi.",
                updatedCount = unreadMessages.Count
            });
        }

        // Mesajı sil
        [HttpDelete("{id:int}")]
        public async Task<IActionResult> Delete(int id)
        {
            var currentUserId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (string.IsNullOrEmpty(currentUserId))
            {
                return Unauthorized();
            }

            var msg = await _context.EmployeeMessages.FindAsync(id);
            if (msg == null)
            {
                return NotFound(new { message = "Mesaj bulunamadı." });
            }

            var isAdmin = User.IsInRole("Admin");
            if (!isAdmin && msg.SenderId != currentUserId && msg.ReceiverId != currentUserId)
            {
                return Forbid();
            }

            _context.EmployeeMessages.Remove(msg);
            await _context.SaveChangesAsync();

            return Ok(new { message = "Mesaj silindi." });
        }
    }
}
