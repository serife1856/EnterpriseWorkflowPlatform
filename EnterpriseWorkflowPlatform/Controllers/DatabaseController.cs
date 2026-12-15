
using EnterpriseWorkflowPlatform.Data;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace EnterpriseWorkflowPlatform.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class DatabaseController : ControllerBase
    {
        private readonly AppDbContext _context;

        public DatabaseController(AppDbContext context)
        {
            _context = context;
        }

        [HttpGet("test")]
        public async Task<IActionResult> TestConnection()
        {
            try
            {
                bool connected = await _context.Database.CanConnectAsync();

                if (connected)
                {
                    return Ok(new
                    {
                        success = true,
                        message = "PostgreSQL bağlantısı başarılı."
                    });
                }

                return StatusCode(503, new
                {
                    success = false,
                    message = "Veritabanına bağlanılamadı."
                });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new
                {
                    success = false,
                    message = "Veritabanı bağlantı hatası.",
                    detail = ex.Message
                });
            }
        }
    }
}
