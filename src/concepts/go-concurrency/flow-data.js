// Step definitions and metadata for the hero Go concurrency illustration.
// Models a classic worker pool: main -> jobs chan -> workers -> results chan -> main.

export const STEPS = [
  {
    label: 'Create channels',
    actor: 'main',
    from: null,
    to: null,
    narration:
      'The main goroutine creates two typed channels: `jobs` to hand out work and `results` to collect answers. Channels are the pipes that connect independent goroutines without shared mutable variables.',
    fields: [
      ['jobs', 'make(chan int, 3)', 'Buffered channel holding up to 3 pending job IDs.'],
      ['results', 'make(chan int, 3)', 'Buffered channel where workers send finished values.'],
      ['wg', 'sync.WaitGroup', 'Counter that tracks how many workers are still running.'],
    ],
  },
  {
    label: 'Spawn workers',
    actor: 'workers',
    from: 'main',
    to: 'w1',
    narration:
      'Prefixing a function call with `go` starts a new goroutine and returns immediately. Both workers begin waiting on `<-jobs`, parked cheaply in user space until work arrives.',
    fields: [
      ['syntax', 'go worker(id, jobs, results, &wg)', 'Starts a lightweight goroutine (~2 KB initial stack).'],
      ['state', 'waiting on <-jobs', 'Blocked goroutines do not hold an OS thread hostage.'],
      ['wg.Add(2)', 'counter = 2', 'Records two active workers before they start.'],
    ],
  },
  {
    label: 'Send jobs and close',
    actor: 'main',
    from: 'main',
    to: 'jobs',
    narration:
      'Main pushes three jobs into `jobs` and calls `close(jobs)`. Closing tells receivers that no more values will ever be sent, so their `for j := range jobs` loops know when to exit.',
    fields: [
      ['send', 'jobs <- 1, 2, 3', 'Each value is copied into the channel buffer.'],
      ['close', 'close(jobs)', 'Only the sender should close a channel, never a receiver.'],
      ['ownership', 'transferred', 'Main no longer mutates the job data after sending it.'],
    ],
  },
  {
    label: 'Workers pull concurrently',
    actor: 'workers',
    from: 'jobs',
    to: 'w2',
    narration:
      'The Go runtime wakes the waiting workers and schedules them across available CPU cores. Each job is delivered to exactly one worker; the channel synchronizes access automatically so no mutex is needed.',
    fields: [
      ['Worker 1', 'receives job 1, then job 3', 'Pulls from `jobs` until the channel is drained and closed.'],
      ['Worker 2', 'receives job 2', 'Runs in parallel on another CPU core when `GOMAXPROCS > 1`.'],
      ['locking', 'internal to hchan', 'The channel runtime handles synchronization safely.'],
    ],
  },
  {
    label: 'Send results back',
    actor: 'workers',
    from: 'w1',
    to: 'results',
    narration:
      'As each worker finishes a job, it sends the output into `results`. Once `jobs` is empty and closed, each worker exits its loop and calls `defer wg.Done()`.',
    fields: [
      ['send', 'results <- j * 2', 'Workers push finished values into the results channel.'],
      ['wg.Done()', 'counter -> 0', 'Signals that a worker goroutine has finished all work.'],
    ],
  },
  {
    label: 'Close results & collect',
    actor: 'main',
    from: 'results',
    to: 'main',
    narration:
      'A small helper goroutine waits for `wg.Wait()` and then calls `close(results)`. Main ranges over `results`, prints every answer, and exits cleanly with zero leaked goroutines.',
    fields: [
      ['closer', 'go func() { wg.Wait(); close(results) }()', 'Closes `results` only after every worker has finished.'],
      ['collect', 'for r := range results', 'Drains all remaining values, then exits the loop.'],
      ['leaks', '0 goroutines', 'Every spawned goroutine has returned cleanly.'],
    ],
  },
];
