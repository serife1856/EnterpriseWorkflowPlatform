using EnterpriseWorkflowPlatform.Data;
using EnterpriseWorkflowPlatform.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;

namespace EnterpriseWorkflowPlatform.Controllers
{
    public class UpdateUserDepartmentRequest
    {
        public int? DepartmentId { get; set; }
    }

    public class UpdateUserDetailsRequest
    {
        public string FirstName { get; set; } = string.Empty;
        public string LastName { get; set; } = string.Empty;
        public string? Title { get; set; }
        public int? DepartmentId { get; set; }
        public decimal? Salary { get; set; }
        public int RemainingLeaveDays { get; set; } = 14;
        public string? WorkStartTime { get; set; }
        public DateTime? HireDate { get; set; }
        public string? PhoneNumber { get; set; }
        public string? About { get; set; }
        public bool IsActive { get; set; } = true;
        public string? Role { get; set; }
        public string? ProfilePictureUrl { get; set; }
    }

    public class PromoteUserRequest
    {
        public string? Title { get; set; }
        public string? Role { get; set; }
        public int? DepartmentId { get; set; }
        public decimal? Salary { get; set; }
    }

    public class UpdateUserAccessRequest
    {
        public bool IsActive { get; set; }
    }

    public class UpdateUserPhotoRequest
    {
        public string? ProfilePictureUrl { get; set; }
    }

    [ApiController]
    [Route("api/[controller]")]
    [Authorize]
    public class UsersController : ControllerBase
    {
        private readonly UserManager<ApplicationUser> _userManager;
        private readonly RoleManager<IdentityRole> _roleManager;
        private readonly AppDbContext _context;

        public UsersController(
            UserManager<ApplicationUser> userManager,
            RoleManager<IdentityRole> roleManager,
            AppDbContext context)
        {
            _userManager = userManager;
            _roleManager = roleManager;
            _context = context;
        }

        // Giriş yapan personelin kendi "Hakkında" (Profil) bilgilerini getirir
        [HttpGet("me")]
        public async Task<IActionResult> GetMyProfile()
        {
            var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (string.IsNullOrEmpty(userId))
            {
                return Unauthorized();
            }

            var user = await _context.Users
                .AsNoTracking()
                .Include(u => u.Department)
                .FirstOrDefaultAsync(u => u.Id == userId);

            if (user == null)
            {
                return NotFound(new { message = "Kullanıcı bulunamadı." });
            }

            var roles = await _userManager.GetRolesAsync(user);

            return Ok(new
            {
                user.Id,
                user.FirstName,
                user.LastName,
                user.Email,
                user.PhoneNumber,
                user.Title,
                user.DepartmentId,
                DepartmentName = user.Department?.Name,
                user.Salary,
                user.RemainingLeaveDays,
                user.WorkStartTime,
                user.HireDate,
                user.IsActive,
                user.ProfilePictureUrl,
                user.About,
                Roles = roles
            });
        }

        // Kullanıcıları listele ve isteğe bağlı departmana göre filtrele
        [Authorize(Roles = "Admin")]
        [HttpGet]
        public async Task<IActionResult> GetAll(
            [FromQuery] int? departmentId)
        {
            if (departmentId.HasValue)
            {
                var departmentExists = await _context.Departments
                    .AnyAsync(d => d.Id == departmentId.Value);

                if (!departmentExists)
                {
                    return BadRequest(new
                    {
                        message = "Seçilen departman bulunamadı."
                    });
                }
            }

            var query = _context.Users
                .AsNoTracking()
                .Include(u => u.Department)
                .AsQueryable();

            if (departmentId.HasValue)
            {
                query = query.Where(
                    u => u.DepartmentId == departmentId.Value);
            }

            var users = await query
                .OrderBy(u => u.LastName)
                .ThenBy(u => u.FirstName)
                .ToListAsync();

            var result = new List<object>();

            foreach (var user in users)
            {
                var roles = await _userManager.GetRolesAsync(user);

                result.Add(new
                {
                    user.Id,
                    user.FirstName,
                    user.LastName,
                    user.Email,
                    user.PhoneNumber,
                    user.Title,
                    user.DepartmentId,
                    DepartmentName = user.Department?.Name,
                    user.Salary,
                    user.RemainingLeaveDays,
                    user.WorkStartTime,
                    user.HireDate,
                    user.IsActive,
                    user.ProfilePictureUrl,
                    user.About,
                    Roles = roles
                });
            }

            return Ok(result);
        }

        // Personelin tüm bilgilerini güncelle (Maaş, kalan izin, işe başlama saati, bölüm, unvan, yetki vb.)
        [Authorize(Roles = "Admin")]
        [HttpPut("{id}")]
        public async Task<IActionResult> UpdateUserDetails(
            string id,
            [FromBody] UpdateUserDetailsRequest request)
        {
            var user = await _userManager.FindByIdAsync(id);
            if (user == null)
            {
                return NotFound(new { message = "Personel bulunamadı." });
            }

            if (string.IsNullOrWhiteSpace(request.FirstName) ||
                string.IsNullOrWhiteSpace(request.LastName))
            {
                return BadRequest(new { message = "Ad ve soyad alanları zorunludur." });
            }

            if (request.DepartmentId.HasValue)
            {
                var departmentExists = await _context.Departments
                    .AnyAsync(d => d.Id == request.DepartmentId.Value);

                if (!departmentExists)
                {
                    return BadRequest(new { message = "Seçilen bölüm/departman bulunamadı." });
                }
            }

            var currentUserId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (user.Id == currentUserId && !request.IsActive)
            {
                return BadRequest(new { message = "Kendi hesabınızın erişimini kapatamazsınız." });
            }

            user.FirstName = request.FirstName.Trim();
            user.LastName = request.LastName.Trim();
            user.Title = string.IsNullOrWhiteSpace(request.Title) ? null : request.Title.Trim();
            user.DepartmentId = request.DepartmentId;
            user.Salary = request.Salary;
            user.RemainingLeaveDays = Math.Max(0, request.RemainingLeaveDays);
            user.WorkStartTime = string.IsNullOrWhiteSpace(request.WorkStartTime) ? "09:00" : request.WorkStartTime.Trim();
            if (request.HireDate.HasValue)
            {
                user.HireDate = DateTime.SpecifyKind(request.HireDate.Value.ToUniversalTime(), DateTimeKind.Utc);
            }
            else if (user.HireDate.HasValue)
            {
                user.HireDate = DateTime.SpecifyKind(user.HireDate.Value, DateTimeKind.Utc);
            }
            user.PhoneNumber = string.IsNullOrWhiteSpace(request.PhoneNumber) ? null : request.PhoneNumber.Trim();
            user.About = string.IsNullOrWhiteSpace(request.About) ? null : request.About.Trim();
            user.IsActive = request.IsActive;

            if (!user.IsActive)
            {
                user.LockoutEnabled = true;
                user.LockoutEnd = DateTimeOffset.MaxValue;
            }
            else
            {
                user.LockoutEnd = null;
            }

            var updateResult = await _userManager.UpdateAsync(user);
            if (!updateResult.Succeeded)
            {
                return BadRequest(new
                {
                    errors = updateResult.Errors.Select(e => e.Description)
                });
            }

            if (!string.IsNullOrWhiteSpace(request.Role))
            {
                var targetRole = request.Role.Trim();
                if (!await _roleManager.RoleExistsAsync(targetRole))
                {
                    await _roleManager.CreateAsync(new IdentityRole(targetRole));
                }

                var currentRoles = await _userManager.GetRolesAsync(user);
                if (user.Id == currentUserId && !string.Equals(targetRole, "Admin", StringComparison.OrdinalIgnoreCase))
                {
                    return BadRequest(new { message = "Kendi Admin yetkinizi kaldıramazsınız." });
                }

                var rolesToRemove = currentRoles
                    .Where(r => !string.Equals(r, targetRole, StringComparison.OrdinalIgnoreCase))
                    .ToList();

                if (rolesToRemove.Count > 0)
                {
                    var removeResult = await _userManager.RemoveFromRolesAsync(user, rolesToRemove);
                    if (!removeResult.Succeeded)
                    {
                        return BadRequest(new
                        {
                            errors = removeResult.Errors.Select(e => e.Description)
                        });
                    }
                }

                if (!currentRoles.Contains(targetRole, StringComparer.OrdinalIgnoreCase))
                {
                    var addResult = await _userManager.AddToRoleAsync(user, targetRole);
                    if (!addResult.Succeeded)
                    {
                        return BadRequest(new
                        {
                            errors = addResult.Errors.Select(e => e.Description)
                        });
                    }
                }
            }

            var updatedRoles = await _userManager.GetRolesAsync(user);

            return Ok(new
            {
                message = "Personel bilgileri başarıyla güncellendi.",
                user.Id,
                user.FirstName,
                user.LastName,
                user.Title,
                user.DepartmentId,
                user.Salary,
                user.RemainingLeaveDays,
                user.WorkStartTime,
                user.HireDate,
                user.IsActive,
                user.ProfilePictureUrl,
                user.About,
                Roles = updatedRoles
            });
        }

        // Personel Terfi ve Yetkilendirme (Unvan, Rol/Yetki, Departman, Maaş)
        [Authorize(Roles = "Admin")]
        [HttpPut("{id}/promote")]
        public async Task<IActionResult> PromoteUser(
            string id,
            [FromBody] PromoteUserRequest request)
        {
            var user = await _userManager.FindByIdAsync(id);
            if (user == null)
            {
                return NotFound(new { message = "Personel bulunamadı." });
            }

            if (request.DepartmentId.HasValue)
            {
                var departmentExists = await _context.Departments
                    .AnyAsync(d => d.Id == request.DepartmentId.Value);

                if (!departmentExists)
                {
                    return BadRequest(new { message = "Seçilen bölüm/departman bulunamadı." });
                }
                user.DepartmentId = request.DepartmentId;
            }

            if (request.Title != null)
            {
                user.Title = string.IsNullOrWhiteSpace(request.Title) ? null : request.Title.Trim();
            }

            if (request.Salary.HasValue)
            {
                user.Salary = request.Salary.Value;
            }

            var updateResult = await _userManager.UpdateAsync(user);
            if (!updateResult.Succeeded)
            {
                return BadRequest(new
                {
                    errors = updateResult.Errors.Select(e => e.Description)
                });
            }

            if (!string.IsNullOrWhiteSpace(request.Role))
            {
                var targetRole = request.Role.Trim();
                var currentUserId = User.FindFirstValue(ClaimTypes.NameIdentifier);
                if (user.Id == currentUserId && !string.Equals(targetRole, "Admin", StringComparison.OrdinalIgnoreCase))
                {
                    return BadRequest(new { message = "Kendi Admin yetkinizi kaldıramazsınız." });
                }

                if (!await _roleManager.RoleExistsAsync(targetRole))
                {
                    await _roleManager.CreateAsync(new IdentityRole(targetRole));
                }

                var currentRoles = await _userManager.GetRolesAsync(user);
                var rolesToRemove = currentRoles
                    .Where(r => !string.Equals(r, targetRole, StringComparison.OrdinalIgnoreCase))
                    .ToList();

                if (rolesToRemove.Count > 0)
                {
                    var removeResult = await _userManager.RemoveFromRolesAsync(user, rolesToRemove);
                    if (!removeResult.Succeeded)
                    {
                        return BadRequest(new
                        {
                            errors = removeResult.Errors.Select(e => e.Description)
                        });
                    }
                }

                if (!currentRoles.Contains(targetRole, StringComparer.OrdinalIgnoreCase))
                {
                    var addResult = await _userManager.AddToRoleAsync(user, targetRole);
                    if (!addResult.Succeeded)
                    {
                        return BadRequest(new
                        {
                            errors = addResult.Errors.Select(e => e.Description)
                        });
                    }
                }
            }

            var roles = await _userManager.GetRolesAsync(user);

            return Ok(new
            {
                message = "Personel terfi ve yetkilendirme işlemi tamamlandı.",
                user.Id,
                user.Title,
                user.DepartmentId,
                user.Salary,
                Roles = roles
            });
        }

        // İşten çıkan veya çıkarılan personelin erişimini kapatma / açma
        [Authorize(Roles = "Admin")]
        [HttpPut("{id}/access")]
        public async Task<IActionResult> UpdateAccess(
            string id,
            [FromBody] UpdateUserAccessRequest request)
        {
            var user = await _userManager.FindByIdAsync(id);
            if (user == null)
            {
                return NotFound(new { message = "Personel bulunamadı." });
            }

            var currentUserId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (user.Id == currentUserId && !request.IsActive)
            {
                return BadRequest(new { message = "Kendi hesabınızın erişimini kapatamazsınız." });
            }

            user.IsActive = request.IsActive;
            if (!request.IsActive)
            {
                user.LockoutEnabled = true;
                user.LockoutEnd = DateTimeOffset.MaxValue;
            }
            else
            {
                user.LockoutEnd = null;
            }

            var result = await _userManager.UpdateAsync(user);
            if (!result.Succeeded)
            {
                return BadRequest(new
                {
                    errors = result.Errors.Select(e => e.Description)
                });
            }

            return Ok(new
            {
                message = user.IsActive
                    ? "Personelin sistem erişimi yeniden açıldı."
                    : "Personelin sistem erişimi kapatıldı (İşten çıkış/çıkarılma uygulandı).",
                user.Id,
                user.IsActive
            });
        }

        // Personel resmi ekle veya güncelle
        [Authorize(Roles = "Admin")]
        [HttpPut("{id}/photo")]
        [HttpPost("{id}/photo")]
        public async Task<IActionResult> UpdatePhoto(
            string id,
            [FromBody] UpdateUserPhotoRequest request)
        {
            var user = await _userManager.FindByIdAsync(id);
            if (user == null)
            {
                return NotFound(new { message = "Personel bulunamadı." });
            }

            if (string.IsNullOrWhiteSpace(request.ProfilePictureUrl))
            {
                return BadRequest(new { message = "Geçerli bir resim verisi gönderilmedi." });
            }

            user.ProfilePictureUrl = request.ProfilePictureUrl;
            var result = await _userManager.UpdateAsync(user);

            if (!result.Succeeded)
            {
                return BadRequest(new
                {
                    errors = result.Errors.Select(e => e.Description)
                });
            }

            return Ok(new
            {
                message = "Personel fotoğrafı başarıyla güncellendi.",
                user.Id,
                user.ProfilePictureUrl
            });
        }

        // Personel resmini sil
        [Authorize(Roles = "Admin")]
        [HttpDelete("{id}/photo")]
        public async Task<IActionResult> DeletePhoto(string id)
        {
            var user = await _userManager.FindByIdAsync(id);
            if (user == null)
            {
                return NotFound(new { message = "Personel bulunamadı." });
            }

            user.ProfilePictureUrl = null;
            var result = await _userManager.UpdateAsync(user);

            if (!result.Succeeded)
            {
                return BadRequest(new
                {
                    errors = result.Errors.Select(e => e.Description)
                });
            }

            return Ok(new
            {
                message = "Personel fotoğrafı silindi.",
                user.Id,
                ProfilePictureUrl = (string?)null
            });
        }

        // Kullanıcının departmanını güncelle
        [Authorize(Roles = "Admin")]
        [HttpPut("{id}/department")]
        public async Task<IActionResult> UpdateDepartment(
            string id,
            [FromBody] UpdateUserDepartmentRequest request)
        {
            var user = await _userManager.FindByIdAsync(id);

            if (user == null)
            {
                return NotFound(new
                {
                    message = "Kullanıcı bulunamadı."
                });
            }

            if (request.DepartmentId.HasValue)
            {
                var departmentExists = await _context.Departments
                    .AnyAsync(d => d.Id == request.DepartmentId.Value);

                if (!departmentExists)
                {
                    return BadRequest(new
                    {
                        message = "Seçilen departman bulunamadı."
                    });
                }
            }

            user.DepartmentId = request.DepartmentId;

            var updateResult = await _userManager.UpdateAsync(user);

            if (!updateResult.Succeeded)
            {
                return BadRequest(new
                {
                    errors = updateResult.Errors
                        .Select(e => e.Description)
                });
            }

            return Ok(new
            {
                message = "Kullanıcının departmanı güncellendi.",
                user.Id,
                user.DepartmentId
            });
        }
    }
}
