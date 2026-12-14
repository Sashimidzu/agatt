using Microsoft.Web.WebView2.Core;
using System.IO;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;

namespace KeyView;

public partial class MainWindow : Window
{
    const string StartUrl = "https://keyview.example/index.html";
    const string Help = "W A S D  прокрутка     •     Пробел  экран вниз     •     Q / E  выбор ссылки     •     Enter  открыть     •     1–9  быстрый переход";
    string mode = "images";
    bool ready;

    public MainWindow()
    {
        InitializeComponent();
        Pictures.IsChecked = true;
        Closed += (_, _) => Browser.Dispose();
    }

    async void Start(object sender, RoutedEventArgs e)
    {
        try
        {
            var cache = Path.Combine(Environment.GetFolderPath(
                Environment.SpecialFolder.LocalApplicationData), "KeyView", "Profile");
            Directory.CreateDirectory(cache);
            using (File.Create(Path.Combine(cache, Path.GetRandomFileName()),
                4096, FileOptions.DeleteOnClose)) { }
            var env = await CoreWebView2Environment.CreateAsync(null, cache);
            await Browser.EnsureCoreWebView2Async(env);
            var core = Browser.CoreWebView2;
            core.SetVirtualHostNameToFolderMapping("keyview.example",
                Path.Combine(AppContext.BaseDirectory, "Demo"), CoreWebView2HostResourceAccessKind.Deny);
            await core.AddScriptToExecuteOnDocumentCreatedAsync(
                File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "navigation.js")));
            core.NavigationStarting += (_, args) => {
                if (!Valid(args.Uri)) {
                    args.Cancel = true;
                    Status.Text = "Разрешены только HTTP и HTTPS.";
                    return;
                }
                Status.Text = "Загрузка…";
            };
            core.SourceChanged += (_, _) => Address.Text = core.Source;
            core.DocumentTitleChanged += (_, _) => Title = core.DocumentTitle + "  —  KeyView";
            core.NewWindowRequested += (_, args) => {
                args.Handled = true;
                string url = args.Uri;
                Dispatcher.InvokeAsync(() => Navigate(url));
            };
            core.DOMContentLoaded += async (_, _) => await ApplyMode();
            core.NavigationCompleted += async (_, args) => {
                if (!args.IsSuccess) {
                    if (args.WebErrorStatus != CoreWebView2WebErrorStatus.OperationCanceled)
                        Status.Text = "Не удалось открыть страницу — " + args.WebErrorStatus;
                    return;
                }
                Status.Text = Help;
                await ApplyMode();
            };
            ready = true;
            Navigate(StartUrl);
        }
        catch (Exception ex)
        {
            Status.Text = "Ошибка запуска";
            MessageBox.Show("Проверьте WebView2 Runtime и права записи в %LOCALAPPDATA%\\KeyView.\n"
                + ex.Message, "KeyView");
        }
    }

    static bool Valid(string url) =>
        Uri.IsWellFormedUriString(url, UriKind.Absolute) &&
        Uri.TryCreate(url, UriKind.Absolute, out var uri) &&
        uri.Scheme is "http" or "https" && uri.Host.Length > 0;

    void Navigate(string url)
    {
        if (!ready) return;
        if (!Valid(url)) {
            Status.Text = "Некорректный адрес. Пример — https://example.org";
            return;
        }
        Browser.CoreWebView2.Navigate(url);
        Browser.Focus();
    }

    void Home(object sender, RoutedEventArgs e) => Navigate(StartUrl);

    void Go(object sender, RoutedEventArgs e)
    {
        var url = Address.Text.Trim();
        Navigate(url.Contains("://") ? url : "https://" + url);
    }

    void AddressKey(object sender, KeyEventArgs e)
    {
        if (e.Key != Key.Enter) return;
        e.Handled = true;
        Go(sender, e);
    }

    async void ChangeMode(object sender, RoutedEventArgs e)
    {
        mode = (string)((RadioButton)sender).Tag;
        if (!ready || Browser == null) return;
        await ApplyMode();
        Browser.Focus();
    }

    async Task ApplyMode()
    {
        if (ready && IsLoaded)
            await Browser.ExecuteScriptAsync($"window.keyViewMode?.('{mode}')");
    }
}
