
using EnterpriseWorkflowPlatform.Models;
using Microsoft.AspNetCore.Identity;

namespace EnterpriseWorkflowPlatform.Data
{
    public static class AdminSetup
    {
        public static async Task AssignAdminAsync(
            UserManager<ApplicationUser> userManager,
            string email)
        {
            var user = await userManager.FindByEmailAsync(email);

            if (user == null)
            {
                return;
            }

            if (!await userManager.IsInRoleAsync(user, "Admin"))
            {
                var result = await userManager.AddToRoleAsync(
                    user, "Admin");

                if (!result.Succeeded)
                {
                    throw new InvalidOperationException(
                        string.Join(", ",
                            result.Errors.Select(e => e.Description)));
                }
            }
        }
    }
}
