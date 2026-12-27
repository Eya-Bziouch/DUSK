// Reads and controls the Spotify desktop app through the Windows media session API.
// stdout: one JSON object per line. stdin: playpause | pause | next | previous | quit.
// Must stay C# 5: it is built with the compiler that ships with Windows.
using System;
using System.Collections.Generic;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using Windows.Foundation;
using Windows.Media.Control;
using Windows.Storage.Streams;

static class MediaHelper
{
    static readonly object Gate = new object();
    static readonly SemaphoreSlim Emitting = new SemaphoreSlim(1, 1);
    static readonly JavaScriptSerializer Json = new JavaScriptSerializer { MaxJsonLength = int.MaxValue };
    static GlobalSystemMediaTransportControlsSessionManager manager;
    static GlobalSystemMediaTransportControlsSession current;
    static string sentCover;

    static int Main()
    {
        Console.OutputEncoding = new UTF8Encoding(false);
        try
        {
            manager = GlobalSystemMediaTransportControlsSessionManager.RequestAsync().ToTask().Result;
        }
        catch (Exception e)
        {
            Write(new Dictionary<string, object> { { "type", "error" }, { "message", e.GetBaseException().Message } });
            return 1;
        }
        manager.SessionsChanged += (s, e) => Attach();
        Attach();

        string line;
        while ((line = Console.ReadLine()) != null)
        {
            if (line == "quit") break;
            Command(line.Trim()).Wait();
        }
        return 0;
    }

    static bool IsSpotify(string id)
    {
        return id.StartsWith("SpotifyAB.SpotifyMusic", StringComparison.OrdinalIgnoreCase)
            || id.Equals("Spotify.exe", StringComparison.OrdinalIgnoreCase)
            || id.Equals("Spotify", StringComparison.OrdinalIgnoreCase);
    }

    static void Attach()
    {
        lock (Gate)
        {
            GlobalSystemMediaTransportControlsSession found = null;
            foreach (var s in manager.GetSessions())
                if (IsSpotify(s.SourceAppUserModelId)) { found = s; break; }

            if (current != null)
            {
                current.MediaPropertiesChanged -= OnMedia;
                current.PlaybackInfoChanged -= OnPlayback;
                current.TimelinePropertiesChanged -= OnTimeline;
            }
            current = found;
            if (current != null)
            {
                current.MediaPropertiesChanged += OnMedia;
                current.PlaybackInfoChanged += OnPlayback;
                current.TimelinePropertiesChanged += OnTimeline;
            }
        }
        Emit(true);
    }

    static void OnMedia(GlobalSystemMediaTransportControlsSession s, MediaPropertiesChangedEventArgs e) { Emit(true); }
    static void OnPlayback(GlobalSystemMediaTransportControlsSession s, PlaybackInfoChangedEventArgs e) { Emit(false); }
    static void OnTimeline(GlobalSystemMediaTransportControlsSession s, TimelinePropertiesChangedEventArgs e) { Emit(false); }

    // The cover can arrive in a later event than the title, so every media event reads it again.
    static async void Emit(bool readCover)
    {
        await Emitting.WaitAsync();
        try
        {
            var session = current;
            if (session == null)
            {
                sentCover = null;
                Write(new Dictionary<string, object> { { "type", "closed" } });
                return;
            }
            var media = await session.TryGetMediaPropertiesAsync().ToTask();
            var playback = session.GetPlaybackInfo();
            var timeline = session.GetTimelineProperties();
            var message = new Dictionary<string, object>
            {
                { "type", "track" },
                { "title", media.Title },
                { "artist", media.Artist },
                { "album", media.AlbumTitle },
                { "playing", playback.PlaybackStatus == GlobalSystemMediaTransportControlsSessionPlaybackStatus.Playing },
                { "canNext", playback.Controls.IsNextEnabled },
                { "canPrevious", playback.Controls.IsPreviousEnabled },
                { "positionMs", (long)timeline.Position.TotalMilliseconds },
                { "durationMs", (long)timeline.EndTime.TotalMilliseconds },
                { "updatedAt", timeline.LastUpdatedTime.ToUnixTimeMilliseconds() },
            };
            if (readCover)
            {
                string cover = await ReadCover(media);
                if (cover == null || cover != sentCover) message["cover"] = cover;
                sentCover = cover;
            }
            Write(message);
        }
        catch (Exception e)
        {
            // The session can vanish between two calls when Spotify closes.
            Write(new Dictionary<string, object> { { "type", "warning" }, { "message", e.GetBaseException().Message } });
        }
        finally { Emitting.Release(); }
    }

    static async Task<string> ReadCover(GlobalSystemMediaTransportControlsSessionMediaProperties media)
    {
        if (media.Thumbnail == null) return null;
        using (var stream = await media.Thumbnail.OpenReadAsync().ToTask())
        using (var reader = new DataReader(stream.GetInputStreamAt(0)))
        {
            uint size = await reader.LoadAsync((uint)stream.Size).ToTask();
            var bytes = new byte[size];
            reader.ReadBytes(bytes);
            string type = string.IsNullOrEmpty(stream.ContentType) ? "image/png" : stream.ContentType;
            return "data:" + type + ";base64," + Convert.ToBase64String(bytes);
        }
    }

    static async Task Command(string name)
    {
        bool ok = false;
        try
        {
            var session = current;
            if (session != null)
            {
                if (name == "playpause") ok = await session.TryTogglePlayPauseAsync().ToTask();
                else if (name == "pause") ok = await session.TryPauseAsync().ToTask();
                else if (name == "next") ok = await session.TrySkipNextAsync().ToTask();
                else if (name == "previous") ok = await session.TrySkipPreviousAsync().ToTask();
            }
        }
        catch (Exception) { ok = false; }
        Write(new Dictionary<string, object> { { "type", "result" }, { "command", name }, { "ok", ok } });
    }

    static void Write(Dictionary<string, object> value)
    {
        lock (Json)
        {
            Console.Out.WriteLine(Json.Serialize(value));
            Console.Out.Flush();
        }
    }
}

/// Replaces System.Runtime.WindowsRuntime, whose types need the full Windows SDK at compile time.
static class AsyncOperationExtensions
{
    public static Task<T> ToTask<T>(this IAsyncOperation<T> operation)
    {
        var source = new TaskCompletionSource<T>();
        operation.Completed = (op, status) =>
        {
            if (status == AsyncStatus.Completed) source.TrySetResult(op.GetResults());
            else if (status == AsyncStatus.Canceled) source.TrySetCanceled();
            else source.TrySetException(op.ErrorCode ?? new Exception("Windows media call failed"));
        };
        return source.Task;
    }
}
