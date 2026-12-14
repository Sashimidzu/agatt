using Microsoft.Web.WebView2.Wpf;
using Microsoft.Web.WebView2.Core;
using System.IO;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;

namespace KeyView;

public partial class MainWindow : Window
{
    const string StartUrl = "https://keyview.example/index.html";
    static string KeyboardHint(string source) =>
        Uri.TryCreate(source, UriKind.Absolute, out var uri) &&
        uri.Host == "keyview.example" && uri.AbsolutePath.Equals("/table.html", StringComparison.OrdinalIgnoreCase)
            ? string.Empty
            : "W A S D  прокрутка     •     Пробел  экран вниз     •     Q / E  выбор ссылки     •     Enter  открыть     •     1–9  быстрый переход";

    string mode = "images";
    CoreWebView2Environment? environment;
    WebView2? Current => (Tabs.SelectedItem as ListBoxItem)?.Tag as WebView2;
    bool ready => Current?.CoreWebView2 != null;

    void Toggle(object sender, RoutedEventArgs e) =>
        Sidebar.Visibility = Sidebar.IsVisible ? Visibility.Collapsed : Visibility.Visible;
    void Minimize(object sender, RoutedEventArgs e) => WindowState = WindowState.Minimized;
    void Maximize(object sender, RoutedEventArgs e) => WindowState =
        WindowState == WindowState.Maximized ? WindowState.Normal : WindowState.Maximized;
    void Exit(object sender, RoutedEventArgs e) => Close();

    void History(object sender, RoutedEventArgs e)
    {
        if (Current?.CoreWebView2 is not { } core) return;
        if (sender == Back) { if (core.CanGoBack) core.GoBack(); }
        else if (sender == Forward) { if (core.CanGoForward) core.GoForward(); }
        else core.Reload();
        Current.Focus();
    }

    void UpdateHistory()
    {
        Back.IsEnabled = Current?.CoreWebView2?.CanGoBack == true;
        Forward.IsEnabled = Current?.CoreWebView2?.CanGoForward == true;
    }

    async void SelectTab(object sender, SelectionChangedEventArgs e)
    {
        foreach (WebView2 view in Pages.Children)
            view.Visibility = view == Current ? Visibility.Visible : Visibility.Hidden;
        UpdateHistory();
        if (Current is not { } page) return;
        Address.Text = page.CoreWebView2?.Source ?? "";
        Title = ((ListBoxItem)Tabs.SelectedItem).Content + " — KeyView";
        Status.Text = page.CoreWebView2 is { } browserCore ? KeyboardHint(browserCore.Source) : "Загрузка…";
        page.Focus();
        await ApplyMode();
    }

    void CloseTab(object sender, RoutedEventArgs e)
    {
        var item = (ListBoxItem)((Button)sender).TemplatedParent;
        var view = (WebView2)item.Tag;
        int index = Tabs.Items.IndexOf(item);
        Tabs.Items.Remove(item);
        Pages.Children.Remove(view);
        view.Dispose();
        if (Tabs.Items.Count == 0) NewTab(sender, e);
        else if (Current == null) Tabs.SelectedIndex = Math.Min(index, Tabs.Items.Count - 1);
    }

    public MainWindow()
    {
        InitializeComponent();
        Pictures.IsChecked = true;
        Closed += (_, _) => { foreach (WebView2 view in Pages.Children) view.Dispose(); };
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
            environment = await CoreWebView2Environment.CreateAsync(null, cache);
            NewTab(sender, e);
        }
        catch (Exception ex)
        {
            Status.Text = "Ошибка запуска";
            MessageBox.Show("Проверьте WebView2 Runtime и доступ к профилю.\n" + ex.Message);
        }
    }

    async void NewTab(object sender, RoutedEventArgs e)
    {
        if (environment == null) return;
        var Browser = new WebView2();
        var tab = new ListBoxItem { Content = "Новая вкладка", Tag = Browser };
        Pages.Children.Add(Browser);
        Tabs.Items.Add(tab);
        Tabs.SelectedItem = tab;
        Tabs.ScrollIntoView(tab);
        try
        {
            await Browser.EnsureCoreWebView2Async(environment);
            if (!Pages.Children.Contains(Browser)) return;
            var core = Browser.CoreWebView2;
            core.SetVirtualHostNameToFolderMapping("keyview.example",
                Path.Combine(AppContext.BaseDirectory, "Demo"), CoreWebView2HostResourceAccessKind.Deny);
            await core.AddScriptToExecuteOnDocumentCreatedAsync(
                File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "navigation.js")));
            core.NavigationStarting += (_, args) => {
                if (Current != Browser && Valid(args.Uri)) return;
                if (!Valid(args.Uri)) {
                    args.Cancel = true;
                    Status.Text = "Разрешены только HTTP и HTTPS.";
                    return;
                }
                Status.Text = "Загрузка…";
            };
            core.SourceChanged += (_, _) => { if (Current == Browser) Address.Text = core.Source; };
            core.HistoryChanged += (_, _) => UpdateHistory();
            core.DocumentTitleChanged += (_, _) => {
                tab.Content = string.IsNullOrWhiteSpace(core.DocumentTitle) ? core.Source : core.DocumentTitle;
                if (Current == Browser) Title = tab.Content + " — KeyView";
            };
            core.NewWindowRequested += (_, args) => {
                args.Handled = true;
                string url = args.Uri;
                Dispatcher.InvokeAsync(() => { if (Valid(url) && Pages.Children.Contains(Browser)) core.Navigate(url); });
            };
            core.DOMContentLoaded += async (_, _) => { if (Current == Browser) await ApplyMode(); };
            core.NavigationCompleted += async (_, args) => {
                if (Current != Browser) return;
                if (!args.IsSuccess) {
                    if (args.WebErrorStatus != CoreWebView2WebErrorStatus.OperationCanceled)
                        Status.Text = "Не удалось открыть страницу — " + args.WebErrorStatus;
                    return;
                }
                Status.Text = KeyboardHint(core.Source);
                await ApplyMode();
            };
            if (Pages.Children.Contains(Browser)) core.Navigate(StartUrl);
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
        Current!.CoreWebView2.Navigate(url);
        Current!.Focus();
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
        if (!ready || Current == null) return;
        await ApplyMode();
        Current!.Focus();
    }

    async Task ApplyMode()
    {
        if (ready && IsLoaded)
            await Current!.ExecuteScriptAsync($"window.keyViewMode?.('{mode}')");
    }
}
