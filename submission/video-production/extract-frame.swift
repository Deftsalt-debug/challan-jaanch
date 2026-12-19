import AVFoundation
import ImageIO
import UniformTypeIdentifiers

func fail(_ message: String) -> Never {
  fputs("extract-frame: \(message)\n", stderr)
  exit(1)
}

let args = CommandLine.arguments
guard args.count == 4, let seconds = Double(args[2]), seconds.isFinite, seconds >= 0 else {
  fail("usage: extract-frame.swift VIDEO TIME_SECONDS OUTPUT_PNG")
}
let output = URL(fileURLWithPath: args[3])
guard !FileManager.default.fileExists(atPath: output.path) else { fail("output already exists") }

let asset = AVURLAsset(url: URL(fileURLWithPath: args[1]))
let generator = AVAssetImageGenerator(asset: asset)
generator.appliesPreferredTrackTransform = true
let image: CGImage
do {
  image = try await generator.image(at: CMTime(seconds: seconds, preferredTimescale: 600)).image
} catch { fail(error.localizedDescription) }
guard let destination = CGImageDestinationCreateWithURL(output as CFURL, UTType.png.identifier as CFString, 1, nil) else {
  fail("could not create image destination")
}
CGImageDestinationAddImage(destination, image, nil)
guard CGImageDestinationFinalize(destination) else { fail("could not write frame") }
