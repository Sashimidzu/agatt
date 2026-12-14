using System.Windows;
namespace KeyView;

public partial class App : Application
{
    public App()
    {
        DispatcherUnhandledException += (_, e) => {
            Report(e.Exception);
            e.Handled = true;
            Shutdown(1);
        };
        AppDomain.CurrentDomain.UnhandledException += (_, e) => Report(e.ExceptionObject);
        TaskScheduler.UnobservedTaskException += (_, e) => {
            Report(e.Exception);
            e.SetObserved();
        };
    }

    static void Report(object error) => MessageBox.Show(
        error is Exception ex ? ex.GetBaseException().Message : error.ToString(),
        "Ошибка KeyView", MessageBoxButton.OK, MessageBoxImage.Error);
}
