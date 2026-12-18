CREATE TABLE "assets" (
	"id" serial PRIMARY KEY NOT NULL,
	"nama" text NOT NULL,
	"lokasi" text DEFAULT '' NOT NULL,
	"kategori" text DEFAULT '' NOT NULL,
	"keterangan" text DEFAULT '' NOT NULL,
	"aktif" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "inspections" (
	"id" serial PRIMARY KEY NOT NULL,
	"jenis" text DEFAULT 'pengecekan' NOT NULL,
	"repair_request_id" integer,
	"asset_id" integer,
	"petugas_id" integer NOT NULL,
	"catatan" text DEFAULT '' NOT NULL,
	"jadwal_pada" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "repair_requests" (
	"id" serial PRIMARY KEY NOT NULL,
	"judul" text NOT NULL,
	"deskripsi" text DEFAULT '' NOT NULL,
	"asset_id" integer,
	"lokasi" text DEFAULT '' NOT NULL,
	"prioritas" text DEFAULT 'sedang' NOT NULL,
	"status" text DEFAULT 'menunggu' NOT NULL,
	"pelapor_id" integer NOT NULL,
	"diproses_oleh_id" integer,
	"diproses_pada" timestamp with time zone,
	"catatan_petugas" text DEFAULT '' NOT NULL,
	"jadwal_pada" timestamp with time zone,
	"selesai_pada" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "spareparts" (
	"id" serial PRIMARY KEY NOT NULL,
	"kode" text,
	"nama" text NOT NULL,
	"kategori" text DEFAULT '' NOT NULL,
	"satuan" text DEFAULT 'pcs' NOT NULL,
	"stok" integer DEFAULT 0 NOT NULL,
	"lokasi" text DEFAULT '' NOT NULL,
	"kondisi" text DEFAULT 'baik' NOT NULL,
	"keterangan" text DEFAULT '' NOT NULL,
	"aktif" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "spareparts_kode_unique" UNIQUE("kode")
);
--> statement-breakpoint
CREATE TABLE "tool_requests" (
	"id" serial PRIMARY KEY NOT NULL,
	"sparepart_id" integer,
	"nama_alat" text NOT NULL,
	"jumlah" integer DEFAULT 1 NOT NULL,
	"alasan" text DEFAULT '' NOT NULL,
	"repair_request_id" integer,
	"status" text DEFAULT 'menunggu' NOT NULL,
	"pemohon_id" integer NOT NULL,
	"diputuskan_oleh_id" integer,
	"diputuskan_pada" timestamp with time zone,
	"catatan_manager" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" serial PRIMARY KEY NOT NULL,
	"nama" text NOT NULL,
	"email" text NOT NULL,
	"password_hash" text NOT NULL,
	"role" text DEFAULT 'karyawan' NOT NULL,
	"aktif" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "inspections" ADD CONSTRAINT "inspections_repair_request_id_repair_requests_id_fk" FOREIGN KEY ("repair_request_id") REFERENCES "public"."repair_requests"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inspections" ADD CONSTRAINT "inspections_asset_id_assets_id_fk" FOREIGN KEY ("asset_id") REFERENCES "public"."assets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inspections" ADD CONSTRAINT "inspections_petugas_id_users_id_fk" FOREIGN KEY ("petugas_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "repair_requests" ADD CONSTRAINT "repair_requests_asset_id_assets_id_fk" FOREIGN KEY ("asset_id") REFERENCES "public"."assets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "repair_requests" ADD CONSTRAINT "repair_requests_pelapor_id_users_id_fk" FOREIGN KEY ("pelapor_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "repair_requests" ADD CONSTRAINT "repair_requests_diproses_oleh_id_users_id_fk" FOREIGN KEY ("diproses_oleh_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tool_requests" ADD CONSTRAINT "tool_requests_sparepart_id_spareparts_id_fk" FOREIGN KEY ("sparepart_id") REFERENCES "public"."spareparts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tool_requests" ADD CONSTRAINT "tool_requests_repair_request_id_repair_requests_id_fk" FOREIGN KEY ("repair_request_id") REFERENCES "public"."repair_requests"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tool_requests" ADD CONSTRAINT "tool_requests_pemohon_id_users_id_fk" FOREIGN KEY ("pemohon_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tool_requests" ADD CONSTRAINT "tool_requests_diputuskan_oleh_id_users_id_fk" FOREIGN KEY ("diputuskan_oleh_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "assets_nama_idx" ON "assets" USING btree ("nama");--> statement-breakpoint
CREATE INDEX "assets_aktif_idx" ON "assets" USING btree ("aktif");--> statement-breakpoint
CREATE INDEX "inspections_repair_idx" ON "inspections" USING btree ("repair_request_id");--> statement-breakpoint
CREATE INDEX "inspections_petugas_idx" ON "inspections" USING btree ("petugas_id");--> statement-breakpoint
CREATE INDEX "inspections_created_idx" ON "inspections" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "repair_status_idx" ON "repair_requests" USING btree ("status");--> statement-breakpoint
CREATE INDEX "repair_pelapor_idx" ON "repair_requests" USING btree ("pelapor_id");--> statement-breakpoint
CREATE INDEX "repair_created_idx" ON "repair_requests" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "repair_asset_idx" ON "repair_requests" USING btree ("asset_id");--> statement-breakpoint
CREATE INDEX "repair_status_created_idx" ON "repair_requests" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "spareparts_nama_idx" ON "spareparts" USING btree ("nama");--> statement-breakpoint
CREATE INDEX "spareparts_aktif_idx" ON "spareparts" USING btree ("aktif");--> statement-breakpoint
CREATE INDEX "spareparts_kategori_idx" ON "spareparts" USING btree ("kategori");--> statement-breakpoint
CREATE INDEX "tool_status_idx" ON "tool_requests" USING btree ("status");--> statement-breakpoint
CREATE INDEX "tool_pemohon_idx" ON "tool_requests" USING btree ("pemohon_id");--> statement-breakpoint
CREATE INDEX "tool_created_idx" ON "tool_requests" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "tool_repair_idx" ON "tool_requests" USING btree ("repair_request_id");--> statement-breakpoint
CREATE INDEX "users_role_idx" ON "users" USING btree ("role");