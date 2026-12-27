// Reads and controls the Spotify desktop app through the Windows media session API.
// stdout: one JSON object per line. stdin: playpause | next | previous | quit.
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
    static string lastTrack = "";
    static string lastCover;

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
        Emit();
    }

    static void OnMedia(GlobalSystemMediaTransportControlsSession s, MediaPropertiesChangedEventArgs e) { Emit(); }
    static void OnPlayback(GlobalSystemMediaTransportControlsSession s, PlaybackInfoChangedEventArgs e) { Emit(); }
    static void OnTimeline(GlobalSystemMediaTransportControlsSession s, TimelinePropertiesChangedEventArgs e) { Emit(); }

    static async void Emit()
    {
        await Emitting.WaitAsync();
        try
        {
            var session = current;
            if (session == null)
            {
                lastTrack = "";
                lastCover = null;
                Write(new Dictionary<string, object> { { "type", "closed" } });
                return;
            }
            var media = await session.TryGetMediaPropertiesAsync().ToTask();
            var playback = session.GetPlaybackInfo();
            var timeline = session.GetTimelineProperties();
            string track = media.Title + "\n" + media.Artist + "\n" + media.AlbumTitle;
            if (track != lastTrack || lastCover == null)
            {
                lastCover = await ReadCover(media);
                lastTrack = track;
            }
            Write(new Dictionary<string, object>
            {
                { "type", "track" },
                { "title", media.Title },
                { "artist", media.Artist },
                { "album", media.AlbumTitle },
                { "cover", lastCover },
                { "playing", playback.PlaybackStatus == GlobalSystemMediaTransportControlsSessionPlaybackStatus.Playing },
                { "canNext", playback.Controls.IsNextEnabled },
                { "canPrevious", playback.Controls.IsPreviousEnabled },
                { "positionMs", (long)timeline.Position.TotalMilliseconds },
                { "durationMs", (long)timeline.EndTime.TotalMilliseconds },
                { "updatedAt", timeline.LastUpdatedTime.ToUnixTimeMilliseconds() },
            });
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
