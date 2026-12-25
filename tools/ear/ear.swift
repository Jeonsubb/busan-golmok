import Foundation
import SoundAnalysis
import AVFoundation
// 맥에 들어 있는 소리 분류기(303가지)에 소리를 들려주고 들리는 이름과 확률을 적는다. 인터넷을 쓰지 않는다
// 사용: ear <소리.pcm 48k 모노> <목록.json [[이름, 시작 초, 길이]]> [상위 몇 개] [json이면 그대로 내보내기]
let A = CommandLine.arguments
let raw = try Data(contentsOf: URL(fileURLWithPath: A[1])); let list = try JSONSerialization.jsonObject(with: Data(contentsOf: URL(fileURLWithPath: A[2]))) as! [[Any]]
let top = A.count > 3 ? Int(A[3])! : 6; let asj = A.count > 4 && A[4] == "json"
let pcm: [Float] = raw.withUnsafeBytes { p in p.bindMemory(to: Int16.self).map { Float($0) / 32768 } }
final class Ob: NSObject, SNResultsObserving { var g: [String: (Double, Double, Int)] = [:]; var n = 0
  func request(_ r: SNRequest, didProduce x: SNResult) { guard let c = x as? SNClassificationResult else { return }; n += 1; for k in c.classifications where k.confidence > 0.02 { let p = g[k.identifier] ?? (0, 0, 0); g[k.identifier] = (max(p.0, k.confidence), p.1 + k.confidence, p.2 + 1) } } }
let fmt = AVAudioFormat(standardFormatWithSampleRate: 48000, channels: 1)!
var out: [String: [String: Double]] = [:]
for e in list {
  let name = e[0] as! String, t = (e[1] as! NSNumber).doubleValue, l = (e[2] as! NSNumber).doubleValue
  let a = max(0, Int((t - 0.25) * 48000)), b = min(pcm.count, Int((t + l + 0.35) * 48000)); var x = Array(pcm[a..<b]); let pk = x.map { abs($0) }.max() ?? 0; if pk > 0 { let g = 0.5 / pk; for i in x.indices { x[i] *= g } }
  // 완전한 무음은 실제 녹음에 없는 상태라, 아주 작은 방 소음을 깐다
  var bedz: Float = 0; var sd: UInt64 = 99; for i in x.indices { sd = sd &* 6364136223846793005 &+ 1442695040888963407; bedz = bedz * 0.96 + (Float(sd >> 40) / 16777216 - 0.5) * 0.009; x[i] += bedz }
  var best: [String: Double] = [:]
  for w in [1.0, 2.0] {
    let an = SNAudioStreamAnalyzer(format: fmt); let rq = try SNClassifySoundRequest(classifierIdentifier: .version1); rq.windowDuration = CMTime(seconds: w, preferredTimescale: 48000); rq.overlapFactor = 0.75
    let o = Ob(); try an.add(rq, withObserver: o); let need = max(x.count, Int(w * 48000) + 4800); let bf = AVAudioPCMBuffer(pcmFormat: fmt, frameCapacity: AVAudioFrameCount(need))!; bf.frameLength = AVAudioFrameCount(need)
    let q = bf.floatChannelData![0]; for i in 0..<need { q[i] = i < x.count ? x[i] : 0 }
    an.analyze(bf, atAudioFramePosition: 0); an.completeAnalysis(); for (k, v) in o.g { best[k] = max(best[k] ?? 0, v.0) }
  }
  out[name] = best
  if !asj { print(name.padding(toLength: 13, withPad: " ", startingAt: 0), String(format: "%.2f ", pk), best.sorted { $0.value > $1.value }.prefix(top).map { "\($0.key) \(String(format: "%.2f", $0.value))" }.joined(separator: ", ")) }
}
if asj { FileHandle.standardOutput.write(try JSONSerialization.data(withJSONObject: out)) }
