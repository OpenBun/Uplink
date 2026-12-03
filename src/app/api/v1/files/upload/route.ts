import { fail, ok } from "@/lib/http";
import { uploadWithBearer } from "@/lib/uploads";

export async function POST(request: Request) {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail("VALIDATION_ERROR", "Send the file as multipart form data.", 400);
  }
  const file = form.get("file");
  if (!(file instanceof File)) {
    return fail("VALIDATION_ERROR", "Choose a file.", 400);
  }
  const saved = await uploadWithBearer(request, file.name, Buffer.from(await file.arrayBuffer()), file.type || "application/octet-stream");
  if (!saved.ok) {
    return fail(saved.code, saved.message, saved.status);
  }
  return ok({ key: saved.key });
}
