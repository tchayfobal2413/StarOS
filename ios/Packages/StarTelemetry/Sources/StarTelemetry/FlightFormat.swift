// French display formatting for flight values.

import Foundation

public enum FlightFormat {
    private static let locale = Locale(identifier: "fr_FR")
    public static let speedOfLight = 299_792_458.0

    private static func number(_ value: Double, digits: Int = 0) -> String {
        value.formatted(.number.precision(.fractionLength(digits)).locale(locale))
    }

    /// m/s below 10 km/s, km/s up to 1 % of c, then a fraction of c (quantum travel).
    public static func speed(_ metersPerSecond: Double) -> String {
        let v = abs(metersPerSecond)
        if v >= speedOfLight / 100 { return "\(number(v / speedOfLight, digits: 2)) c" }
        if v >= 10_000 { return "\(number(v / 1000, digits: 1)) km/s" }
        return "\(number(v)) m/s"
    }

    /// m, km, Mm (thousands of km) or Gm (millions of km).
    public static func distance(_ meters: Double) -> String {
        let d = abs(meters)
        if d >= 1e9 { return "\(number(d / 1e9, digits: 2)) Gm" }
        if d >= 1e6 { return "\(number(d / 1e6, digits: 1)) Mm" }
        if d >= 10_000 { return "\(number(d / 1000, digits: 1)) km" }
        return "\(number(d)) m"
    }

    /// "1:05:09", "4:07" or "0:42".
    public static func duration(_ seconds: Double) -> String {
        let total = max(0, Int(seconds.rounded()))
        let h = total / 3600, m = (total % 3600) / 60, s = total % 60
        return h > 0
            ? "\(h):\(String(format: "%02d", m)):\(String(format: "%02d", s))"
            : "\(m):\(String(format: "%02d", s))"
    }

    /// "312° NO".
    public static func heading(_ degrees: Double) -> String {
        let d = (degrees.truncatingRemainder(dividingBy: 360) + 360).truncatingRemainder(dividingBy: 360)
        let points = ["N", "NE", "E", "SE", "S", "SO", "O", "NO"]
        let index = Int((d / 45).rounded()) % 8
        return "\(Int(d.rounded()) % 360)° \(points[index])"
    }

    /// Signed vertical speed, "+12 m/s" or "-3 m/s".
    public static func verticalSpeed(_ metersPerSecond: Double) -> String {
        let rounded = metersPerSecond.rounded()
        return "\(rounded > 0 ? "+" : rounded < 0 ? "−" : "")\(number(abs(rounded))) m/s"
    }

    public static func gForce(_ g: Double) -> String { "\(number(g, digits: 1)) G" }

    public static func temperature(_ celsius: Double) -> String { "\(number(celsius, digits: 1)) °C" }

    public static func uec(_ amount: Int64) -> String { "\(number(Double(amount))) aUEC" }

    public static func percent(_ ratio: Double) -> String { "\(Int((ratio * 100).rounded())) %" }
}
