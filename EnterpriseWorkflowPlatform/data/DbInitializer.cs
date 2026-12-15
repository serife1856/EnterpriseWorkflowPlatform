
using Microsoft.AspNetCore.Identity;

namespace EnterpriseWorkflowPlatform.Data
{
    public static class DbInitializer
    {
        public static async Task SeedRolesAsync(
            RoleManager<IdentityRole> roleManager)
        {
            string[] roles = { "Admin", "Manager", "Employee" };

            foreach (var role in roles)
            {
                if (!await roleManager.RoleExistsAsync(role))
                {
                    var result = await roleManager.CreateAsync(
                        new IdentityRole(role));

                    if (!result.Succeeded)
                    {
                        throw new InvalidOperationException(
                            $"'{role}' rolü oluşturulamadı: " +
                            string.Join(", ",
                                result.Errors.Select(e => e.Description))
                        );
                    }
                }
            }
        }
    }
}
