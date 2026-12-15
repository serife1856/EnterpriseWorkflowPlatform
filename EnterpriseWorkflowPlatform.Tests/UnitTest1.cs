
using Microsoft.AspNetCore.Mvc.Testing;

namespace EnterpriseWorkflowPlatform.Tests
{
    public class UnitTest1
    {
        [Fact]
        public async Task DestekTalepleri_GirisYapilmadan_401Donmeli()
        {
            await using var factory = new WebApplicationFactory<Program>();
            using var client = factory.CreateClient();

            var response = await client.GetAsync("/api/SupportTickets");

            Assert.Equal(
                System.Net.HttpStatusCode.Unauthorized,
                response.StatusCode);
        }
    }
}
