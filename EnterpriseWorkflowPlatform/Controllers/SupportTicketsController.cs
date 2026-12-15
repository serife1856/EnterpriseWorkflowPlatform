
using EnterpriseWorkflowPlatform.Data;
using EnterpriseWorkflowPlatform.DTOs;
using EnterpriseWorkflowPlatform.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;

namespace EnterpriseWorkflowPlatform.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize]
    public class SupportTicketsController : ControllerBase
    {
        private readonly AppDbContext _context;

        public SupportTicketsController(AppDbContext context)
        {
            _context = context;
        }

        [HttpGet]
        public async Task<ActionResult<List<SupportTicketResponse>>> GetAll()
        {
            var query = _context.SupportTickets.AsQueryable();

            if (!User.IsInRole("Admin"))
            {
                var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);

                if (string.IsNullOrEmpty(userId))
                    return Unauthorized();

                query = query.Where(t => t.CreatedByUserId == userId);
            }

            var tickets = await query
                .OrderByDescending(t => t.CreatedAt)
                .Select(t => new SupportTicketResponse
                {
                    Id = t.Id,
                    Title = t.Title,
                    Description = t.Description,
                    Status = t.Status,
                    CreatedAt = t.CreatedAt,
                    CreatedByUserId = t.CreatedByUserId,
                    CompletionComment = t.CompletionComment,
                    CompletedAt = t.CompletedAt
                })
                .ToListAsync();

            return Ok(tickets);
        }

        [HttpGet("{id:int}")]
        public async Task<ActionResult<SupportTicketResponse>> GetById(int id)
        {
            var ticket = await _context.SupportTickets
                .FirstOrDefaultAsync(t => t.Id == id);

            if (ticket == null)
                return NotFound(new { message = "Destek talebi bulunamadı." });

            if (!User.IsInRole("Admin"))
            {
                var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);

                if (string.IsNullOrEmpty(userId))
                    return Unauthorized();

                if (ticket.CreatedByUserId != userId)
                    return NotFound(new { message = "Destek talebi bulunamadı." });
            }

            return Ok(new SupportTicketResponse
            {
                Id = ticket.Id,
                Title = ticket.Title,
                Description = ticket.Description,
                Status = ticket.Status,
                CreatedAt = ticket.CreatedAt,
                CreatedByUserId = ticket.CreatedByUserId,
                CompletionComment = ticket.CompletionComment,
                CompletedAt = ticket.CompletedAt
            });
        }

        [HttpPost]
        public async Task<ActionResult<SupportTicketResponse>> Create(
            [FromBody] CreateSupportTicketRequest request)
        {
            var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);

            if (string.IsNullOrEmpty(userId))
                return Unauthorized();

            var ticket = new SupportTicket
            {
                Title = request.Title,
                Description = request.Description,
                Status = "Açık",
                CreatedAt = DateTime.UtcNow,
                CreatedByUserId = userId
            };

            _context.SupportTickets.Add(ticket);
            await _context.SaveChangesAsync();

            var response = new SupportTicketResponse
            {
                Id = ticket.Id,
                Title = ticket.Title,
                Description = ticket.Description,
                Status = ticket.Status,
                CreatedAt = ticket.CreatedAt,
                CreatedByUserId = ticket.CreatedByUserId
            };

            return CreatedAtAction(nameof(GetById), new { id = ticket.Id }, response);
        }

        [HttpPut("{id:int}/status")]
        [Authorize(Roles = "Admin")]
        public async Task<IActionResult> UpdateStatus(
            int id,
            [FromBody] UpdateTicketStatusRequest request)
        {
            var allowedStatuses = new[] { "Açık", "İşlemde", "Çözüldü" };
            var status = request.Status;

            if (string.IsNullOrWhiteSpace(status) ||
                !allowedStatuses.Contains(status))
            {
                return BadRequest(new
                {
                    message = "Geçersiz durum. İzin verilen değerler: Açık, İşlemde, Çözüldü."
                });
            }

            var ticket = await _context.SupportTickets.FindAsync(id);

            if (ticket == null)
                return NotFound(new { message = "Destek talebi bulunamadı." });

            ticket.Status = status;
            if (status == "Çözüldü")
            {
                ticket.CompletedAt = DateTime.UtcNow;
            }
            await _context.SaveChangesAsync();

            return Ok(new SupportTicketResponse
            {
                Id = ticket.Id,
                Title = ticket.Title,
                Description = ticket.Description,
                Status = ticket.Status,
                CreatedAt = ticket.CreatedAt,
                CreatedByUserId = ticket.CreatedByUserId,
                CompletionComment = ticket.CompletionComment,
                CompletedAt = ticket.CompletedAt
            });
        }

        [HttpPut("{id:int}/comment")]
        public async Task<IActionResult> UpdateComment(
            int id,
            [FromBody] UpdateEmployeeTaskCommentRequest request)
        {
            var ticket = await _context.SupportTickets.FindAsync(id);
            if (ticket == null)
            {
                return NotFound(new { message = "Destek talebi bulunamadı." });
            }

            var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            var isAdmin = User.IsInRole("Admin");

            if (!isAdmin && ticket.CreatedByUserId != userId)
            {
                return Forbid();
            }

            ticket.CompletionComment = string.IsNullOrWhiteSpace(request.CompletionComment)
                ? null
                : request.CompletionComment.Trim();
            ticket.CompletedAt = DateTime.UtcNow;

            await _context.SaveChangesAsync();

            return Ok(new SupportTicketResponse
            {
                Id = ticket.Id,
                Title = ticket.Title,
                Description = ticket.Description,
                Status = ticket.Status,
                CreatedAt = ticket.CreatedAt,
                CreatedByUserId = ticket.CreatedByUserId,
                CompletionComment = ticket.CompletionComment,
                CompletedAt = ticket.CompletedAt
            });
        }

        [HttpDelete("{id:int}")]
        [Authorize(Roles = "Admin")]
        public async Task<IActionResult> Delete(int id)
        {
            var ticket = await _context.SupportTickets.FindAsync(id);

            if (ticket == null)
                return NotFound(new { message = "Destek talebi bulunamadı." });

            _context.SupportTickets.Remove(ticket);
            await _context.SaveChangesAsync();

            return Ok(new { message = "Destek talebi başarıyla silindi." });
        }
    }
}
