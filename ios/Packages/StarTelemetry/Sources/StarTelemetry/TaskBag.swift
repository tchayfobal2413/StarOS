import Synchronization

/// Keeps the tasks that feed open streams, so close() can stop them.
///
/// Leaving a `for try await` loop early doesn't end an AsyncThrowingStream whose continuation a task
/// still holds: without this, the gRPC call would stay open and a graceful shutdown would wait forever.
final class TaskBag: Sendable {
    private let tasks = Mutex<[Int: Task<Void, Never>]>([:])
    private let nextID = Atomic<Int>(0)

    /// Starts `operation` in a task that is kept until it ends or `cancelAll()` is called.
    func run(_ operation: @escaping @Sendable () async -> Void) -> Task<Void, Never> {
        let id = nextID.add(1, ordering: .relaxed).newValue
        let task = Task {
            await operation()
            _ = self.tasks.withLock { $0.removeValue(forKey: id) }
        }
        tasks.withLock { $0[id] = task }
        return task
    }

    func cancelAll() {
        let running = tasks.withLock { tasks in
            defer { tasks.removeAll() }
            return Array(tasks.values)
        }
        running.forEach { $0.cancel() }
    }
}
