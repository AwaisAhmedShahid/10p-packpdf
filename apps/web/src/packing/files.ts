export async function filesFromDataTransfer(data: DataTransfer): Promise<{ files: File[]; folderName?: string }> {
  const collected: File[] = [];
  let folderName: string | undefined;
  const items = [...data.items];

  if (items.length === 0) {
    return { files: [...data.files] };
  }

  for (const item of items) {
    const entry = item.webkitGetAsEntry?.();
    if (entry?.isDirectory) {
      folderName ??= entry.name;
      collected.push(...(await readEntry(entry)));
      continue;
    }
    const file = item.getAsFile();
    if (file) collected.push(file);
  }

  return { files: collected, folderName };
}

function readEntry(entry: FileSystemEntry): Promise<File[]> {
  if (entry.isFile) {
    return new Promise((resolve) => {
      (entry as FileSystemFileEntry).file(
        (file) => resolve([file]),
        () => resolve([]),
      );
    });
  }
  if (!entry.isDirectory) return Promise.resolve([]);
  const reader = (entry as FileSystemDirectoryEntry).createReader();
  return new Promise((resolve) => {
    const all: File[] = [];
    const readBatch = () => {
      reader.readEntries(
        (entries) => {
          if (entries.length === 0) {
            resolve(all);
            return;
          }
          void (async () => {
            for (const child of entries) all.push(...(await readEntry(child)));
            readBatch();
          })();
        },
        () => resolve(all),
      );
    };
    readBatch();
  });
}

export function folderNameFromFiles(files: readonly File[]): string | undefined {
  const relative = (files[0] as File & { webkitRelativePath?: string } | undefined)?.webkitRelativePath;
  const segment = relative?.split("/")[0];
  return segment || undefined;
}
