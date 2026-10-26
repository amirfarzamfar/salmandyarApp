using Microsoft.AspNetCore.Http;
using SixLabors.ImageSharp;
using SixLabors.ImageSharp.Formats.Jpeg;
using SixLabors.ImageSharp.PixelFormats;
using SixLabors.ImageSharp.Processing;

namespace Salmandyar.API.Services;

public static class PatientProfileDocumentStorage
{
    public const long MaxUploadBytes = 50L * 1024 * 1024;
    public const long MaxLabUploadBytes = 10L * 1024 * 1024;
    public const long MaxProfileDocumentImageBytes = 900L * 1024;
    public const int UploadOverheadBytes = 64 * 1024;
    public const long MaxProfileDocumentRequestBytes = MaxProfileDocumentImageBytes + UploadOverheadBytes;

    public static readonly HashSet<string> AllowedProfileDocumentExtensions = new(StringComparer.OrdinalIgnoreCase)
    {
        ".jpg",
        ".jpeg",
        ".png",
        ".webp"
    };

    public static readonly HashSet<string> AllowedProfileDocumentMimeTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        "image/jpeg",
        "image/png",
        "image/webp"
    };

    public static async Task<StoredPatientDocument> SaveLabOriginalAsync(
        IFormFile file, string uploadsFolder, CancellationToken cancellationToken)
    {
        var extension = Path.GetExtension(file.FileName).ToLowerInvariant();
        var allowed = new Dictionary<string, string>
        {
            [".jpg"] = "image/jpeg", [".jpeg"] = "image/jpeg", [".png"] = "image/png",
            [".webp"] = "image/webp", [".pdf"] = "application/pdf"
        };
        if (file.Length <= 0 || file.Length > MaxLabUploadBytes ||
            !allowed.TryGetValue(extension, out var mime) || file.ContentType != mime)
            throw new ArgumentException("فایل باید تصویر JPG، PNG، WEBP یا PDF و حداکثر ۱۰ مگابایت باشد.");

        await using var input = file.OpenReadStream();
        var header = new byte[12];
        var read = await input.ReadAsync(header, cancellationToken);
        var valid = extension switch
        {
            ".pdf" => read >= 5 && System.Text.Encoding.ASCII.GetString(header, 0, 5) == "%PDF-",
            ".jpg" or ".jpeg" => read >= 3 && header[0] == 0xff && header[1] == 0xd8 && header[2] == 0xff,
            ".png" => read >= 8 && header.AsSpan(0, 8).SequenceEqual(new byte[] { 137, 80, 78, 71, 13, 10, 26, 10 }),
            ".webp" => read >= 12 && System.Text.Encoding.ASCII.GetString(header, 0, 4) == "RIFF" &&
                System.Text.Encoding.ASCII.GetString(header, 8, 4) == "WEBP",
            _ => false
        };
        if (!valid) throw new ArgumentException("محتوای فایل با نوع انتخاب‌شده مطابقت ندارد.");
        if (extension != ".pdf")
        {
            await using var imageStream = file.OpenReadStream();
            var info = await Image.IdentifyAsync(imageStream, cancellationToken);
            if ((long)info.Width * info.Height > 40_000_000)
                throw new ArgumentException("ابعاد تصویر بیش از حد مجاز است.");
        }

        // Preserve the original medical document; do not recompress or publish under wwwroot.
        Directory.CreateDirectory(uploadsFolder);
        var name = $"{Guid.NewGuid():N}{extension}";
        var path = Path.Combine(uploadsFolder, name);
        try
        {
            await using var output = new FileStream(path, FileMode.CreateNew, FileAccess.Write, FileShare.None);
            await using var original = file.OpenReadStream();
            await original.CopyToAsync(output, cancellationToken);
        }
        catch
        {
            if (File.Exists(path)) File.Delete(path);
            throw;
        }
        return new StoredPatientDocument(name, path, extension);
    }

    private const int MaxImageWidth = 2200;
    private const int MaxImageHeight = 2200;
    private const int PreferredMinImageBytes = 200 * 1024;
    private const int PreferredMaxImageBytes = 1024 * 1024;
    private const int HardMaxImageBytes = 1536 * 1024;

    private static readonly int[] QualitySteps = [92, 90, 88, 86, 84, 82, 80, 78, 76];
    private static readonly double[] ResizeFactors = [1d, 0.96d, 0.92d, 0.88d, 0.84d, 0.8d, 0.76d];

    private static readonly HashSet<string> CompressibleImageExtensions = new(StringComparer.OrdinalIgnoreCase)
    {
        ".jpg",
        ".jpeg",
        ".png",
        ".bmp",
        ".gif",
        ".webp",
        ".tif",
        ".tiff"
    };

    public static readonly HashSet<string> AllowedDocumentExtensions = new(StringComparer.OrdinalIgnoreCase)
    {
        ".pdf",
        ".jpg",
        ".jpeg",
        ".png",
        ".bmp",
        ".gif",
        ".webp",
        ".tif",
        ".tiff",
        ".doc",
        ".docx",
        ".xls",
        ".xlsx",
        ".csv",
        ".txt",
        ".rtf",
        ".zip",
        ".rar",
        ".7z"
    };

    public static async Task<StoredPatientDocument> SaveProfileDocumentOriginalAsync(
        Stream fileStream,
        string originalFileName,
        string contentType,
        string uploadsFolder,
        long? contentLength = null,
        CancellationToken ct = default)
    {
        var sanitizedFileName = SanitizeSegment(originalFileName);
        var extension = Path.GetExtension(sanitizedFileName).ToLowerInvariant();

        if (string.IsNullOrWhiteSpace(extension) || !AllowedProfileDocumentExtensions.Contains(extension))
        {
            throw new ArgumentException("فرمت فایل مجاز نیست. لطفاً تصویر را با فرمت JPG، PNG یا WEBP انتخاب کنید.");
        }

        var extToMime = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
        {
            [".jpg"] = "image/jpeg",
            [".jpeg"] = "image/jpeg",
            [".png"] = "image/png",
            [".webp"] = "image/webp"
        };

        var expectedMime = extToMime.GetValueOrDefault(extension, string.Empty);
        if (!string.IsNullOrWhiteSpace(contentType))
        {
            if (!AllowedProfileDocumentMimeTypes.Contains(contentType))
            {
                throw new ArgumentException("فرمت فایل مجاز نیست. لطفاً تصویر را با فرمت JPG، PNG یا WEBP انتخاب کنید.");
            }

            if (!string.Equals(contentType, expectedMime, StringComparison.OrdinalIgnoreCase))
            {
                throw new ArgumentException("محتوای فایل با نوع انتخاب‌شده مطابقت ندارد.");
            }
        }

        long streamLength = 0;
        if (fileStream.CanSeek)
        {
            streamLength = fileStream.Length;
        }
        else if (contentLength.HasValue)
        {
            streamLength = contentLength.Value;
        }

        if (streamLength > MaxProfileDocumentImageBytes)
        {
            throw new ArgumentException("حجم فایل انتخاب‌شده بیشتر از ۹۰۰ کیلوبایت است. لطفاً تصویر کم‌حجم‌تری انتخاب کنید.");
        }

        Stream? headerStream = null;
        try
        {
            if (fileStream.CanSeek)
            {
                fileStream.Seek(0, SeekOrigin.Begin);
                headerStream = fileStream;
            }
            else
            {
                var memoryStream = new MemoryStream();
                await fileStream.CopyToAsync(memoryStream, ct);
                memoryStream.Seek(0, SeekOrigin.Begin);
                headerStream = memoryStream;
            }

            var header = new byte[12];
            var headerBytesRead = await headerStream.ReadAsync(header, 0, header.Length, ct);

            var signatureValid = false;
            switch (extension)
            {
                case ".jpg":
                case ".jpeg":
                    signatureValid = headerBytesRead >= 3 &&
                                     header[0] == 0xFF &&
                                     header[1] == 0xD8 &&
                                     header[2] == 0xFF;
                    break;
                case ".png":
                    signatureValid = headerBytesRead >= 8 &&
                                     header[0] == 0x89 &&
                                     header[1] == 0x50 &&
                                     header[2] == 0x4E &&
                                     header[3] == 0x47 &&
                                     header[4] == 0x0D &&
                                     header[5] == 0x0A &&
                                     header[6] == 0x1A &&
                                     header[7] == 0x0A;
                    break;
                case ".webp":
                    var riffOk = headerBytesRead >= 4 &&
                                 System.Text.Encoding.ASCII.GetString(header, 0, 4) == "RIFF";
                    var webpOk = headerBytesRead >= 12 &&
                                 System.Text.Encoding.ASCII.GetString(header, 8, 4) == "WEBP";
                    signatureValid = riffOk && webpOk;
                    break;
            }

            if (!signatureValid)
            {
                throw new ArgumentException("محتوای فایل با نوع انتخاب‌شده مطابقت ندارد.");
            }

            if (headerStream.CanSeek)
            {
                headerStream.Seek(0, SeekOrigin.Begin);
            }

            if (streamLength == 0 && headerStream.CanSeek)
            {
                streamLength = headerStream.Length;
                if (streamLength > MaxProfileDocumentImageBytes)
                {
                    throw new ArgumentException("حجم فایل انتخاب‌شده بیشتر از ۹۰۰ کیلوبایت است. لطفاً تصویر کم‌حجم‌تری انتخاب کنید.");
                }
            }

            Directory.CreateDirectory(uploadsFolder);

            var storedFileName = $"{Guid.NewGuid():N}{extension}";
            var storedFilePath = Path.Combine(uploadsFolder, storedFileName);

            try
            {
                await using (var outputStream = new FileStream(storedFilePath, FileMode.CreateNew, FileAccess.Write, FileShare.None))
                {
                    await headerStream.CopyToAsync(outputStream, ct);
                }
            }
            catch
            {
                if (File.Exists(storedFilePath))
                {
                    File.Delete(storedFilePath);
                }
                throw;
            }

            return new StoredPatientDocument(storedFileName, storedFilePath, extension);
        }
        finally
        {
            if (headerStream != null && headerStream != fileStream)
            {
                await headerStream.DisposeAsync();
            }
        }
    }

    public static async Task<StoredPatientDocument> SaveOptimizedAsync(
        IFormFile file,
        string uploadsFolder,
        string baseFileName,
        CancellationToken cancellationToken = default)
    {
        Directory.CreateDirectory(uploadsFolder);

        var originalExtension = Path.GetExtension(file.FileName);
        if (CompressibleImageExtensions.Contains(originalExtension))
        {
            await using var inputStream = file.OpenReadStream();
            using var image = await Image.LoadAsync<Rgba32>(inputStream, cancellationToken);
            using var normalizedImage = NormalizeDocumentImage(image);
            var optimizedBytes = await EncodeDocumentImageAsync(normalizedImage, cancellationToken);

            var optimizedFileName = $"{baseFileName}.jpg";
            var optimizedFilePath = Path.Combine(uploadsFolder, optimizedFileName);
            await File.WriteAllBytesAsync(optimizedFilePath, optimizedBytes, cancellationToken);

            return new StoredPatientDocument(optimizedFileName, optimizedFilePath, ".jpg");
        }

        var safeExtension = string.IsNullOrWhiteSpace(originalExtension)
            ? ".bin"
            : originalExtension.ToLowerInvariant();
        var storedFileName = $"{baseFileName}{safeExtension}";
        var storedFilePath = Path.Combine(uploadsFolder, storedFileName);

        await using (var outputStream = new FileStream(storedFilePath, FileMode.Create, FileAccess.Write, FileShare.None))
        await using (var inputStream = file.OpenReadStream())
        {
            await inputStream.CopyToAsync(outputStream, cancellationToken);
        }

        return new StoredPatientDocument(storedFileName, storedFilePath, safeExtension);
    }

    public static string SanitizeSegment(string value)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            return "document";
        }

        var invalidChars = Path.GetInvalidFileNameChars();
        var sanitizedChars = value
            .Trim()
            .Select(ch => invalidChars.Contains(ch) || char.IsWhiteSpace(ch) ? '_' : ch)
            .ToArray();

        return new string(sanitizedChars);
    }

    private static Image<Rgba32> NormalizeDocumentImage(Image<Rgba32> sourceImage)
    {
        var normalizedImage = sourceImage.Clone(context =>
        {
            context.AutoOrient();

            if (sourceImage.Width > MaxImageWidth || sourceImage.Height > MaxImageHeight)
            {
                context.Resize(new ResizeOptions
                {
                    Mode = ResizeMode.Max,
                    Size = new Size(MaxImageWidth, MaxImageHeight),
                    Sampler = KnownResamplers.Lanczos3
                });
            }
        });

        var flattenedImage = new Image<Rgba32>(normalizedImage.Width, normalizedImage.Height, Color.White);
        flattenedImage.Mutate(context => context.DrawImage(normalizedImage, 1f));
        normalizedImage.Dispose();

        return flattenedImage;
    }

    private static async Task<byte[]> EncodeDocumentImageAsync(Image<Rgba32> image, CancellationToken cancellationToken)
    {
        byte[]? preferredCandidate = null;
        byte[]? fallbackCandidate = null;
        byte[]? smallestCandidate = null;

        foreach (var resizeFactor in ResizeFactors)
        {
            using var workingImage = resizeFactor >= 0.999d
                ? image.Clone()
                : image.Clone(context => context.Resize(new ResizeOptions
                {
                    Mode = ResizeMode.Max,
                    Size = new Size(
                        Math.Max(1, (int)Math.Round(image.Width * resizeFactor)),
                        Math.Max(1, (int)Math.Round(image.Height * resizeFactor))),
                    Sampler = KnownResamplers.Lanczos3
                }));

            foreach (var quality in QualitySteps)
            {
                var encodedBytes = await EncodeJpegAsync(workingImage, quality, cancellationToken);

                if (smallestCandidate == null || encodedBytes.Length < smallestCandidate.Length)
                {
                    smallestCandidate = encodedBytes;
                }

                if (encodedBytes.Length <= HardMaxImageBytes && fallbackCandidate == null)
                {
                    fallbackCandidate = encodedBytes;
                }

                if (encodedBytes.Length is >= PreferredMinImageBytes and <= PreferredMaxImageBytes)
                {
                    return encodedBytes;
                }

                if (encodedBytes.Length <= HardMaxImageBytes && preferredCandidate == null)
                {
                    preferredCandidate = encodedBytes;
                }
            }
        }

        return preferredCandidate ?? fallbackCandidate ?? smallestCandidate ?? await EncodeJpegAsync(image, 76, cancellationToken);
    }

    private static async Task<byte[]> EncodeJpegAsync(Image<Rgba32> image, int quality, CancellationToken cancellationToken)
    {
        await using var memoryStream = new MemoryStream();
        await image.SaveAsJpegAsync(
            memoryStream,
            new JpegEncoder
            {
                Quality = quality,
                Interleaved = true
            },
            cancellationToken);

        return memoryStream.ToArray();
    }
}

public sealed record StoredPatientDocument(string FileName, string FilePath, string StoredExtension);
