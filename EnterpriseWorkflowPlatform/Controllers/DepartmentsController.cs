
using EnterpriseWorkflowPlatform.Data;
using EnterpriseWorkflowPlatform.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.ComponentModel.DataAnnotations;

namespace EnterpriseWorkflowPlatform.Controllers
{
    public class CreateDepartmentRequest
    {
        [Required]
        [MaxLength(100)]
        public string Name { get; set; } = string.Empty;
    }

    [ApiController]
    [Route("api/[controller]")]
    public class DepartmentsController : ControllerBase
    {
        private readonly AppDbContext _context;

        public DepartmentsController(AppDbContext context)
        {
            _context = context;
        }

        // Departmanları listele
        [HttpGet]
        public async Task<IActionResult> GetAll()
        {
            var departments = await _context.Departments
                .AsNoTracking()
                .OrderBy(d => d.Name)
                .Select(d => new
                {
                    d.Id,
                    d.Name,
                    UserCount = d.Users.Count()
                })
                .ToListAsync();

            return Ok(departments);
        }

        // Yalnızca Admin yeni departman oluşturabilir
        [Authorize(Roles = "Admin")]
        [HttpPost]
        public async Task<IActionResult> Create(
            [FromBody] CreateDepartmentRequest request)
        {
            var name = request.Name?.Trim();

            if (string.IsNullOrWhiteSpace(name))
            {
                return BadRequest(new
                {
                    message = "Bölüm/departman adı boş olamaz."
                });
            }

            if (name.Length > 100)
            {
                return BadRequest(new
                {
                    message = "Bölüm/departman adı en fazla 100 karakter olabilir."
                });
            }

            var normalizedName = name.ToLower();

            var exists = await _context.Departments
                .AnyAsync(d => d.Name.ToLower() == normalizedName);

            if (exists)
            {
                return Conflict(new
                {
                    message = "Bu bölüm/departman zaten mevcut."
                });
            }

            var department = new Department
            {
                Name = name
            };

            _context.Departments.Add(department);
            await _context.SaveChangesAsync();

            return Ok(new
            {
                message = "Bölüm başarıyla oluşturuldu.",
                department.Id,
                department.Name,
                UserCount = 0
            });
        }

        // Yalnızca Admin departman adını güncelleyebilir
        [Authorize(Roles = "Admin")]
        [HttpPut("{id:int}")]
        public async Task<IActionResult> Update(
            int id,
            [FromBody] CreateDepartmentRequest request)
        {
            var department = await _context.Departments.FindAsync(id);
            if (department == null)
            {
                return NotFound(new { message = "Bölüm bulunamadı." });
            }

            var name = request.Name?.Trim();
            if (string.IsNullOrWhiteSpace(name))
            {
                return BadRequest(new { message = "Bölüm adı boş olamaz." });
            }

            var normalizedName = name.ToLower();
            var exists = await _context.Departments
                .AnyAsync(d => d.Id != id && d.Name.ToLower() == normalizedName);

            if (exists)
            {
                return Conflict(new { message = "Bu isimde başka bir bölüm zaten mevcut." });
            }

            department.Name = name;
            await _context.SaveChangesAsync();

            return Ok(new
            {
                message = "Bölüm başarıyla güncellendi.",
                department.Id,
                department.Name
            });
        }

        // Yalnızca Admin departman silebilir
        [Authorize(Roles = "Admin")]
        [HttpDelete("{id:int}")]
        public async Task<IActionResult> Delete(int id)
        {
            var department = await _context.Departments
                .Include(d => d.Users)
                .FirstOrDefaultAsync(d => d.Id == id);

            if (department == null)
            {
                return NotFound(new { message = "Bölüm bulunamadı." });
            }

            foreach (var user in department.Users)
            {
                user.DepartmentId = null;
            }

            _context.Departments.Remove(department);
            await _context.SaveChangesAsync();

            return Ok(new { message = "Bölüm başarıyla silindi." });
        }
    }
}
