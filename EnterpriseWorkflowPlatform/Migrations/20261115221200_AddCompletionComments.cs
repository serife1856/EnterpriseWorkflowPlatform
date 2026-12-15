using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EnterpriseWorkflowPlatform.Migrations
{
    /// <inheritdoc />
    public partial class AddCompletionComments : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTime>(
                name: "CompletedAt",
                table: "SupportTickets",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "CompletionComment",
                table: "SupportTickets",
                type: "character varying(5000)",
                maxLength: 5000,
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "CompletedAt",
                table: "EmployeeTasks",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "CompletionComment",
                table: "EmployeeTasks",
                type: "character varying(5000)",
                maxLength: 5000,
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "CompletedAt",
                table: "SupportTickets");

            migrationBuilder.DropColumn(
                name: "CompletionComment",
                table: "SupportTickets");

            migrationBuilder.DropColumn(
                name: "CompletedAt",
                table: "EmployeeTasks");

            migrationBuilder.DropColumn(
                name: "CompletionComment",
                table: "EmployeeTasks");
        }
    }
}
