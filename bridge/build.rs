//! Windows: gives the executable its icon and version details (shown by Explorer and the installer).

fn main() {
    println!("cargo:rerun-if-changed=assets/staros.ico");
    if std::env::var("CARGO_CFG_TARGET_OS").as_deref() != Ok("windows") {
        return;
    }
    let mut resource = winresource::WindowsResource::new();
    resource
        .set_icon("assets/staros.ico")
        .set("ProductName", "StarOS")
        .set("FileDescription", "StarOS - relais Star Citizen pour iPad (non officiel)")
        .set("LegalCopyright", "Projet non officiel, non affilié à Cloud Imperium Games");
    if let Err(error) = resource.compile() {
        // A missing resource compiler only costs the icon.
        println!("cargo:warning=icône Windows non intégrée : {error}");
    }
}
