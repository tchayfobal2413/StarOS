//! How often one address may try something. Kept in memory only, and forgotten after the period.

use std::{
    collections::HashMap,
    net::IpAddr,
    sync::Mutex,
    time::{Duration, Instant},
};

pub struct Limit {
    max: usize,
    period: Duration,
    seen: Mutex<HashMap<IpAddr, Vec<Instant>>>,
}

/// One home has a whole /64 in IPv6: it counts as one address.
fn home(ip: IpAddr) -> IpAddr {
    match ip.to_canonical() {
        IpAddr::V6(v6) => { let s = v6.segments(); IpAddr::from([s[0], s[1], s[2], s[3], 0, 0, 0, 0]) }
        v4 => v4,
    }
}

impl Limit {
    pub fn new(max: usize, period: Duration) -> Self {
        Self { max, period, seen: Mutex::default() }
    }

    fn with<T>(&self, ip: IpAddr, f: impl FnOnce(&mut Vec<Instant>) -> T) -> T {
        let mut seen = self.seen.lock().unwrap();
        seen.retain(|_, times| { times.retain(|t| t.elapsed() < self.period); !times.is_empty() });
        f(seen.entry(home(ip)).or_default())
    }

    pub fn reached(&self, ip: IpAddr) -> bool {
        self.with(ip, |times| times.len() >= self.max)
    }

    pub fn count(&self, ip: IpAddr) {
        self.with(ip, |times| times.push(Instant::now()));
    }
}
