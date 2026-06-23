export async function uploadFileToS3(file: File): Promise<string>;
export async function uploadFileToS3(file: File, key: string): Promise<string>;
export async function uploadFileToS3(file: File, key?: string): Promise<string> {
  console.log("Mock S3 Upload llamado para el archivo:", file.name);
  return key ? `/mock-uploads/${key}/${file.name}` : `/mock-uploads/${file.name}`;
}
