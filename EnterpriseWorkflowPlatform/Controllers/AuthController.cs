
using EnterpriseWorkflowPlatform.DTOs;
using EnterpriseWorkflowPlatform.Models;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.IdentityModel.Tokens;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;

namespace EnterpriseWorkflowPlatform.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class AuthController : ControllerBase
    {
        private readonly UserManager<ApplicationUser> _userManager;
        private readonly IConfiguration _configuration;

        public AuthController(
            UserManager<ApplicationUser> userManager,
            IConfiguration configuration)
        {
            _userManager = userManager;
            _configuration = configuration;
        }

        [HttpPost("register")]
        public async Task<IActionResult> Register(
            RegisterRequest request)
        {
            var existingUser =
                await _userManager.FindByEmailAsync(request.Email);

            if (existingUser != null)
            {
                return BadRequest(new
                {
                    message = "Bu e-posta adresi zaten kayıtlı."
                });
            }

            var user = new ApplicationUser
            {
                UserName = request.Email,
                Email = request.Email,
                FirstName = request.FirstName,
                LastName = request.LastName,
                Title = request.Title,
                DepartmentId = request.DepartmentId,
                RemainingLeaveDays = 14,
                WorkStartTime = "09:00",
                HireDate = DateTime.UtcNow,
                IsActive = true
            };

            var result = await _userManager.CreateAsync(
                user, request.Password);

            if (!result.Succeeded)
            {
                return BadRequest(new
                {
                    errors = result.Errors.Select(
                        error => error.Description)
                });
            }

            var roleResult = await _userManager.AddToRoleAsync(
                user, "Employee");

            if (!roleResult.Succeeded)
            {
                await _userManager.DeleteAsync(user);

                return StatusCode(500, new
                {
                    message = "Kullanıcıya rol atanamadı.",
                    errors = roleResult.Errors.Select(
                        error => error.Description)
                });
            }

            return Ok(new
            {
                message = "Kullanıcı başarıyla oluşturuldu.",
                firstName = user.FirstName,
                lastName = user.LastName,
                title = user.Title,
                departmentId = user.DepartmentId,
                role = "Employee"
            });
        }

        [HttpPost("login")]
        public async Task<IActionResult> Login(
            LoginRequest request)
        {
            var user =
                await _userManager.FindByEmailAsync(request.Email);

            if (user == null ||
                !await _userManager.CheckPasswordAsync(
                    user, request.Password))
            {
                return Unauthorized(new
                {
                    message = "E-posta veya parola hatalı."
                });
            }

            if (!user.IsActive)
            {
                return StatusCode(403, new
                {
                    message = "Hesabınızın erişimi yönetici tarafından kapatılmıştır. İşten ayrılma veya çıkarılma nedeniyle sisteme giriş yapamazsınız."
                });
            }

            var jwtKey = _configuration["Jwt:Key"]
                ?? throw new InvalidOperationException(
                    "JWT Key bulunamadı.");

            var issuer = _configuration["Jwt:Issuer"];
            var audience = _configuration["Jwt:Audience"];

            var expiryMinutes = int.Parse(
                _configuration["Jwt:ExpiryMinutes"] ?? "60");

            var expiresAt =
                DateTime.UtcNow.AddMinutes(expiryMinutes);

            var roles = await _userManager.GetRolesAsync(user);

            var claims = new List<Claim>
            {
                new Claim(ClaimTypes.NameIdentifier, user.Id),
                new Claim(
                    ClaimTypes.Email,
                    user.Email ?? string.Empty),
                new Claim(ClaimTypes.GivenName, user.FirstName),
                new Claim(ClaimTypes.Surname, user.LastName)
            };

            if (!string.IsNullOrWhiteSpace(user.Title))
            {
                claims.Add(new Claim("title", user.Title));
            }

            if (user.DepartmentId.HasValue)
            {
                claims.Add(new Claim(
                    "departmentId",
                    user.DepartmentId.Value.ToString()));
            }

            foreach (var role in roles)
            {
                claims.Add(new Claim(ClaimTypes.Role, role));
            }

            var key = new SymmetricSecurityKey(
                Encoding.UTF8.GetBytes(jwtKey));

            var credentials = new SigningCredentials(
                key, SecurityAlgorithms.HmacSha256);

            var token = new JwtSecurityToken(
                issuer: issuer,
                audience: audience,
                claims: claims,
                expires: expiresAt,
                signingCredentials: credentials);

            var tokenString =
                new JwtSecurityTokenHandler().WriteToken(token);

            return Ok(new LoginResponse
            {
                Id = user.Id,
                Token = tokenString,
                Email = user.Email ?? string.Empty,
                FirstName = user.FirstName,
                LastName = user.LastName,
                Title = user.Title,
                DepartmentId = user.DepartmentId,
                Salary = user.Salary,
                RemainingLeaveDays = user.RemainingLeaveDays,
                WorkStartTime = user.WorkStartTime,
                HireDate = user.HireDate,
                IsActive = user.IsActive,
                ProfilePictureUrl = user.ProfilePictureUrl,
                About = user.About,
                ExpiresAt = expiresAt,
                Roles = roles.ToList()
            });
        }
    }
}
