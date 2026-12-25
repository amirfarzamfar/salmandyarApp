using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Salmandyar.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddAdMarketplaceModule : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "AdMarketplaceChatSettings",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    ChatEnabled = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true),
                    SmsNotificationsEnabled = table.Column<bool>(type: "boolean", nullable: false, defaultValue: false),
                    AllowAttachments = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true),
                    MaxMessageLength = table.Column<int>(type: "integer", nullable: false, defaultValue: 2000),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedByUserId = table.Column<string>(type: "text", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AdMarketplaceChatSettings", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "AdMarketplaceListingSettings",
                columns: table => new
                {
                    AdListingId = table.Column<Guid>(type: "uuid", nullable: false),
                    ResponderUserId = table.Column<string>(type: "text", nullable: true),
                    IsChatEnabled = table.Column<bool>(type: "boolean", nullable: false),
                    AutoReplyMessage = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AdMarketplaceListingSettings", x => x.AdListingId);
                    table.ForeignKey(
                        name: "FK_AdMarketplaceListingSettings_AdListings_AdListingId",
                        column: x => x.AdListingId,
                        principalTable: "AdListings",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_AdMarketplaceListingSettings_AspNetUsers_ResponderUserId",
                        column: x => x.ResponderUserId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateTable(
                name: "AdMarketplaceRequests",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    Code = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false),
                    AdListingId = table.Column<Guid>(type: "uuid", nullable: false),
                    SenderUserId = table.Column<string>(type: "text", nullable: false),
                    RequestType = table.Column<string>(type: "text", nullable: false),
                    Status = table.Column<string>(type: "text", nullable: false),
                    Subject = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true),
                    Message = table.Column<string>(type: "character varying(4000)", maxLength: 4000, nullable: false),
                    ContactPhone = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true),
                    AssignedResponderUserId = table.Column<string>(type: "text", nullable: true),
                    AssignedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    LastStatusChangedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    ClosedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AdMarketplaceRequests", x => x.Id);
                    table.ForeignKey(
                        name: "FK_AdMarketplaceRequests_AdListings_AdListingId",
                        column: x => x.AdListingId,
                        principalTable: "AdListings",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_AdMarketplaceRequests_AspNetUsers_AssignedResponderUserId",
                        column: x => x.AssignedResponderUserId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "FK_AdMarketplaceRequests_AspNetUsers_SenderUserId",
                        column: x => x.SenderUserId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "AdMarketplaceAdminNotes",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    RequestId = table.Column<Guid>(type: "uuid", nullable: false),
                    AuthorUserId = table.Column<string>(type: "text", nullable: false),
                    Note = table.Column<string>(type: "character varying(4000)", maxLength: 4000, nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AdMarketplaceAdminNotes", x => x.Id);
                    table.ForeignKey(
                        name: "FK_AdMarketplaceAdminNotes_AdMarketplaceRequests_RequestId",
                        column: x => x.RequestId,
                        principalTable: "AdMarketplaceRequests",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_AdMarketplaceAdminNotes_AspNetUsers_AuthorUserId",
                        column: x => x.AuthorUserId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "AdMarketplaceConversations",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    RequestId = table.Column<Guid>(type: "uuid", nullable: false),
                    Status = table.Column<string>(type: "text", nullable: false),
                    LastMessageAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AdMarketplaceConversations", x => x.Id);
                    table.ForeignKey(
                        name: "FK_AdMarketplaceConversations_AdMarketplaceRequests_RequestId",
                        column: x => x.RequestId,
                        principalTable: "AdMarketplaceRequests",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "AdMarketplaceTimelineEvents",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    RequestId = table.Column<Guid>(type: "uuid", nullable: false),
                    EventType = table.Column<string>(type: "text", nullable: false),
                    Title = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    Description = table.Column<string>(type: "text", nullable: true),
                    ActorUserId = table.Column<string>(type: "text", nullable: true),
                    OccurredAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AdMarketplaceTimelineEvents", x => x.Id);
                    table.ForeignKey(
                        name: "FK_AdMarketplaceTimelineEvents_AdMarketplaceRequests_RequestId",
                        column: x => x.RequestId,
                        principalTable: "AdMarketplaceRequests",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_AdMarketplaceTimelineEvents_AspNetUsers_ActorUserId",
                        column: x => x.ActorUserId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateTable(
                name: "AdMarketplaceConversationParticipants",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    ConversationId = table.Column<Guid>(type: "uuid", nullable: false),
                    UserId = table.Column<string>(type: "text", nullable: false),
                    RoleLabel = table.Column<string>(type: "text", nullable: false),
                    JoinedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    LastReadAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AdMarketplaceConversationParticipants", x => x.Id);
                    table.ForeignKey(
                        name: "FK_AdMarketplaceConversationParticipants_AdMarketplaceConversa~",
                        column: x => x.ConversationId,
                        principalTable: "AdMarketplaceConversations",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_AdMarketplaceConversationParticipants_AspNetUsers_UserId",
                        column: x => x.UserId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "AdMarketplaceMessages",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    ConversationId = table.Column<Guid>(type: "uuid", nullable: false),
                    SenderUserId = table.Column<string>(type: "text", nullable: true),
                    MessageType = table.Column<string>(type: "text", nullable: false),
                    Body = table.Column<string>(type: "character varying(4000)", maxLength: 4000, nullable: false),
                    SentAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AdMarketplaceMessages", x => x.Id);
                    table.ForeignKey(
                        name: "FK_AdMarketplaceMessages_AdMarketplaceConversations_Conversati~",
                        column: x => x.ConversationId,
                        principalTable: "AdMarketplaceConversations",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_AdMarketplaceMessages_AspNetUsers_SenderUserId",
                        column: x => x.SenderUserId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateTable(
                name: "AdMarketplaceReports",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    ConversationId = table.Column<Guid>(type: "uuid", nullable: false),
                    ReporterUserId = table.Column<string>(type: "text", nullable: false),
                    Reason = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    Description = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: true),
                    Status = table.Column<string>(type: "text", nullable: false),
                    ReviewedByUserId = table.Column<string>(type: "text", nullable: true),
                    ReviewedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AdMarketplaceReports", x => x.Id);
                    table.ForeignKey(
                        name: "FK_AdMarketplaceReports_AdMarketplaceConversations_Conversatio~",
                        column: x => x.ConversationId,
                        principalTable: "AdMarketplaceConversations",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_AdMarketplaceReports_AspNetUsers_ReporterUserId",
                        column: x => x.ReporterUserId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_AdMarketplaceReports_AspNetUsers_ReviewedByUserId",
                        column: x => x.ReviewedByUserId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateTable(
                name: "AdMarketplaceMessageAttachments",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    MessageId = table.Column<Guid>(type: "uuid", nullable: false),
                    OriginalFileName = table.Column<string>(type: "text", nullable: false),
                    StoredFileName = table.Column<string>(type: "text", nullable: false),
                    ContentType = table.Column<string>(type: "text", nullable: false),
                    FileUrl = table.Column<string>(type: "text", nullable: false),
                    FileSizeBytes = table.Column<long>(type: "bigint", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AdMarketplaceMessageAttachments", x => x.Id);
                    table.ForeignKey(
                        name: "FK_AdMarketplaceMessageAttachments_AdMarketplaceMessages_Messa~",
                        column: x => x.MessageId,
                        principalTable: "AdMarketplaceMessages",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_AdMarketplaceAdminNotes_AuthorUserId",
                table: "AdMarketplaceAdminNotes",
                column: "AuthorUserId");

            migrationBuilder.CreateIndex(
                name: "IX_AdMarketplaceAdminNotes_RequestId",
                table: "AdMarketplaceAdminNotes",
                column: "RequestId");

            migrationBuilder.CreateIndex(
                name: "IX_AdMarketplaceConversationParticipants_ConversationId_UserId",
                table: "AdMarketplaceConversationParticipants",
                columns: new[] { "ConversationId", "UserId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_AdMarketplaceConversationParticipants_UserId",
                table: "AdMarketplaceConversationParticipants",
                column: "UserId");

            migrationBuilder.CreateIndex(
                name: "IX_AdMarketplaceConversations_RequestId",
                table: "AdMarketplaceConversations",
                column: "RequestId");

            migrationBuilder.CreateIndex(
                name: "IX_AdMarketplaceListingSettings_ResponderUserId",
                table: "AdMarketplaceListingSettings",
                column: "ResponderUserId");

            migrationBuilder.CreateIndex(
                name: "IX_AdMarketplaceMessageAttachments_MessageId",
                table: "AdMarketplaceMessageAttachments",
                column: "MessageId");

            migrationBuilder.CreateIndex(
                name: "IX_AdMarketplaceMessages_ConversationId_SentAt",
                table: "AdMarketplaceMessages",
                columns: new[] { "ConversationId", "SentAt" });

            migrationBuilder.CreateIndex(
                name: "IX_AdMarketplaceMessages_SenderUserId",
                table: "AdMarketplaceMessages",
                column: "SenderUserId");

            migrationBuilder.CreateIndex(
                name: "IX_AdMarketplaceReports_ConversationId",
                table: "AdMarketplaceReports",
                column: "ConversationId");

            migrationBuilder.CreateIndex(
                name: "IX_AdMarketplaceReports_ReporterUserId",
                table: "AdMarketplaceReports",
                column: "ReporterUserId");

            migrationBuilder.CreateIndex(
                name: "IX_AdMarketplaceReports_ReviewedByUserId",
                table: "AdMarketplaceReports",
                column: "ReviewedByUserId");

            migrationBuilder.CreateIndex(
                name: "IX_AdMarketplaceReports_Status",
                table: "AdMarketplaceReports",
                column: "Status");

            migrationBuilder.CreateIndex(
                name: "IX_AdMarketplaceRequests_AdListingId_Status",
                table: "AdMarketplaceRequests",
                columns: new[] { "AdListingId", "Status" });

            migrationBuilder.CreateIndex(
                name: "IX_AdMarketplaceRequests_AssignedResponderUserId_Status",
                table: "AdMarketplaceRequests",
                columns: new[] { "AssignedResponderUserId", "Status" });

            migrationBuilder.CreateIndex(
                name: "IX_AdMarketplaceRequests_Code",
                table: "AdMarketplaceRequests",
                column: "Code",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_AdMarketplaceRequests_CreatedAt",
                table: "AdMarketplaceRequests",
                column: "CreatedAt");

            migrationBuilder.CreateIndex(
                name: "IX_AdMarketplaceRequests_SenderUserId",
                table: "AdMarketplaceRequests",
                column: "SenderUserId");

            migrationBuilder.CreateIndex(
                name: "IX_AdMarketplaceTimelineEvents_ActorUserId",
                table: "AdMarketplaceTimelineEvents",
                column: "ActorUserId");

            migrationBuilder.CreateIndex(
                name: "IX_AdMarketplaceTimelineEvents_RequestId",
                table: "AdMarketplaceTimelineEvents",
                column: "RequestId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "AdMarketplaceAdminNotes");

            migrationBuilder.DropTable(
                name: "AdMarketplaceChatSettings");

            migrationBuilder.DropTable(
                name: "AdMarketplaceConversationParticipants");

            migrationBuilder.DropTable(
                name: "AdMarketplaceListingSettings");

            migrationBuilder.DropTable(
                name: "AdMarketplaceMessageAttachments");

            migrationBuilder.DropTable(
                name: "AdMarketplaceReports");

            migrationBuilder.DropTable(
                name: "AdMarketplaceTimelineEvents");

            migrationBuilder.DropTable(
                name: "AdMarketplaceMessages");

            migrationBuilder.DropTable(
                name: "AdMarketplaceConversations");

            migrationBuilder.DropTable(
                name: "AdMarketplaceRequests");
        }
    }
}
