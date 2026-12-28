use std::cmp::Ordering;

/// Dedicated SMAPI-compatible semantic version parser.
/// Unlike strict semver, Stardew Valley mods commonly use 2-part versions (`1.4`),
/// 4-part versions (`1.6.15.1`), or custom prerelease tags (`2.0.0-beta.1`).
#[derive(Debug, Clone, Eq, PartialEq)]
pub struct SmapiVersion {
    pub major: u64,
    pub minor: u64,
    pub patch: u64,
    pub prerelease: Option<String>,
}

impl SmapiVersion {
    pub fn parse(raw: &str) -> Option<Self> {
        let trimmed = raw.trim().trim_start_matches(['v', 'V']);
        if trimmed.is_empty() {
            return None;
        }

        // Strip build metadata (+...)
        let without_build = trimmed.split('+').next().unwrap_or(trimmed);

        // Split prerelease (-...)
        let (core, prerelease) = match without_build.split_once('-') {
            Some((c, pre)) => (c, Some(pre.trim().to_string()).filter(|s| !s.is_empty())),
            None => (without_build, None),
        };

        let parts: Vec<&str> = core.split('.').collect();
        if parts.is_empty() || parts.len() > 4 {
            return None;
        }

        let major = parts[0].trim().parse::<u64>().ok()?;
        let minor = match parts.get(1) {
            Some(s) => s.trim().parse::<u64>().ok()?,
            None => 0,
        };
        let patch = match parts.get(2) {
            Some(s) => s.trim().parse::<u64>().ok()?,
            None => 0,
        };

        Some(Self {
            major,
            minor,
            patch,
            prerelease,
        })
    }

    pub fn is_older_than(&self, minimum: &Self) -> bool {
        self < minimum
    }
}

impl Ord for SmapiVersion {
    fn cmp(&self, other: &Self) -> Ordering {
        match (self.major, self.minor, self.patch).cmp(&(other.major, other.minor, other.patch)) {
            Ordering::Equal => compare_prerelease(&self.prerelease, &other.prerelease),
            non_eq => non_eq,
        }
    }
}

impl PartialOrd for SmapiVersion {
    fn partial_cmp(&self, other: &Self) -> Option<Ordering> {
        Some(self.cmp(other))
    }
}

fn compare_prerelease(a: &Option<String>, b: &Option<String>) -> Ordering {
    match (a, b) {
        (None, None) => Ordering::Equal,
        (Some(_), None) => Ordering::Less, // prerelease < stable release
        (None, Some(_)) => Ordering::Greater,
        (Some(pa), Some(pb)) => {
            let parts_a: Vec<&str> = pa.split('.').collect();
            let parts_b: Vec<&str> = pb.split('.').collect();
            for (ia, ib) in parts_a.iter().zip(parts_b.iter()) {
                let ord = match (ia.parse::<u64>(), ib.parse::<u64>()) {
                    (Ok(na), Ok(nb)) => na.cmp(&nb),
                    _ => ia.to_ascii_lowercase().cmp(&ib.to_ascii_lowercase()),
                };
                if ord != Ordering::Equal {
                    return ord;
                }
            }
            parts_a.len().cmp(&parts_b.len())
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_two_and_three_part_versions() {
        let v1 = SmapiVersion::parse("1.4").unwrap();
        let v2 = SmapiVersion::parse("1.4.0").unwrap();
        assert_eq!(v1, v2);

        let v3 = SmapiVersion::parse("v4.1.10").unwrap();
        assert_eq!(v3.major, 4);
        assert_eq!(v3.minor, 1);
        assert_eq!(v3.patch, 10);
    }

    #[test]
    fn compares_prerelease_before_stable() {
        let beta1 = SmapiVersion::parse("2.0.0-beta.1").unwrap();
        let beta2 = SmapiVersion::parse("2.0.0-beta.10").unwrap();
        let stable = SmapiVersion::parse("2.0.0").unwrap();
        assert!(beta1 < beta2);
        assert!(beta2 < stable);
        assert!(beta1.is_older_than(&stable));
    }
}
