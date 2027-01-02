use pulldown_cmark::{html, Event, Options, Parser, Tag, TagEnd};

mod metadata;

pub const MAX_INPUT_BYTES: usize = 1_048_576;

pub fn render_json(input: &[u8]) -> String {
    if input.len() > MAX_INPUT_BYTES {
        return error_json("input exceeds 1048576 bytes");
    }
    let source = match std::str::from_utf8(input) {
        Ok(source) => source,
        Err(_) => return error_json("input is not valid UTF-8"),
    };
    let mut output = String::new();
    let source = metadata::render_front_matter(source, &mut output);
    let mut links = Vec::new();
    let mut image_depth = 0;
    let events = Parser::new_ext(source, Options::ENABLE_TABLES).filter_map(|event| match event {
        Event::Start(Tag::Image { dest_url, .. }) => {
            image_depth += 1;
            Some(Event::Text(
                format!("[imagem bloqueada: {dest_url} | ").into(),
            ))
        }
        Event::End(TagEnd::Image) => {
            image_depth -= 1;
            Some(Event::Text("]".into()))
        }
        Event::Text(text) | Event::Code(text) if image_depth > 0 => Some(Event::Text(text)),
        Event::Html(text) | Event::InlineHtml(text) => Some(Event::Text(text)),
        _ if image_depth > 0 => None,
        Event::Start(Tag::Link { ref dest_url, .. }) => {
            let allowed = safe_url(dest_url);
            links.push(allowed);
            allowed.then_some(event)
        }
        Event::End(TagEnd::Link) => links.pop().unwrap_or(false).then_some(event),
        other => Some(other),
    });
    html::push_html(&mut output, events);
    serde_json::json!({"version": 1, "html": output}).to_string()
}

fn error_json(message: &str) -> String {
    serde_json::json!({"version": 1, "error": message}).to_string()
}

fn safe_url(url: &str) -> bool {
    if url
        .chars()
        .any(|c| c.is_control() || c.is_whitespace() || c == '\\')
    {
        return false;
    }
    // Reject percent-encoded ASCII controls too, without rewriting the destination.
    for bytes in url.as_bytes().windows(3) {
        if bytes[0] == b'%' {
            let hex = std::str::from_utf8(&bytes[1..]).unwrap_or("");
            if let Ok(value) = u8::from_str_radix(hex, 16) {
                if value < 0x20 || value == 0x7f {
                    return false;
                }
            }
        }
    }
    let prefix = url.split(['/', '?', '#']).next().unwrap_or("");
    match prefix.split_once(':') {
        Some((scheme, _)) => ["http", "https", "mailto"]
            .iter()
            .any(|allowed| scheme.eq_ignore_ascii_case(allowed)),
        None => !url.starts_with("//"),
    }
}

#[cfg(target_arch = "wasm32")]
mod abi {
    use super::{error_json, render_json, MAX_INPUT_BYTES};

    #[no_mangle]
    pub extern "C" fn alloc(len: u32) -> *mut u8 {
        if len as usize > MAX_INPUT_BYTES {
            return std::ptr::null_mut();
        }
        Box::into_raw(vec![0_u8; len as usize].into_boxed_slice()).cast::<u8>()
    }

    /// # Safety
    /// `ptr` must be a live allocation returned by alloc or render in this instance,
    /// and `len` must be its exact length. Free each allocation exactly once.
    #[no_mangle]
    pub unsafe extern "C" fn dealloc(ptr: *mut u8, len: u32) {
        if !ptr.is_null() {
            // SAFETY: the caller transfers the exact original allocation back.
            unsafe {
                drop(Box::from_raw(std::ptr::slice_from_raw_parts_mut(
                    ptr,
                    len as usize,
                )))
            };
        }
    }

    /// # Safety
    /// Nonempty input must reference a live alloc buffer of at least len bytes.
    /// Input ownership stays with the caller; output ownership transfers to it.
    #[no_mangle]
    pub unsafe extern "C" fn render(ptr: *const u8, len: u32) -> u64 {
        let memory_bytes = core::arch::wasm32::memory_size::<0>() * 65_536;
        let result = if len as usize > MAX_INPUT_BYTES {
            error_json("input exceeds 1048576 bytes")
        } else if len == 0 {
            render_json(&[])
        } else if ptr.is_null() || (ptr as usize).saturating_add(len as usize) > memory_bytes {
            error_json("input pointer is outside memory")
        } else {
            // SAFETY: bounds checked above; allocation validity is the ABI caller's contract.
            render_json(unsafe { std::slice::from_raw_parts(ptr, len as usize) })
        };
        let output = result.into_bytes().into_boxed_slice();
        let output_len = output.len() as u64;
        let output_ptr = Box::into_raw(output).cast::<u8>() as u32;
        (output_len << 32) | u64::from(output_ptr)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn html(input: &str) -> String {
        let value: serde_json::Value =
            serde_json::from_str(&render_json(input.as_bytes())).unwrap();
        assert_eq!(value["version"], 1);
        value["html"].as_str().unwrap().to_owned()
    }

    #[test]
    fn renders_yaml_front_matter_separately_from_markdown() {
        let output = html(concat!(
            "\u{feff}---\r\n",
            "name: Nome alternativo\r\n",
            "title: 'Uma ação: documentação'\r\n",
            "tags: [safari, markdown]\r\n",
            "author:\r\n  name: Autor\r\n",
            "description: |\r\n  Linha um.\r\n  Linha dois.\r\n",
            "html: '<script>teste</script>'\r\n",
            "...\r\n# Documento\r\n\r\n[Guia](guia.md)\r\n",
        ));
        assert!(
            output.contains(
                "<details class=\"sm-metadados\">\n<summary>Uma ação: documentação</summary>\n<dl>"
            ),
            "{output}"
        );
        assert!(
            output.contains("<dt>title</dt><dd>Uma ação: documentação</dd>"),
            "{output}"
        );
        assert!(
            output.contains("<dt>tags</dt><dd><ul><li>safari</li><li>markdown</li></ul></dd>"),
            "{output}"
        );
        assert!(
            output.contains("<dt>author</dt><dd><dl><dt>name</dt><dd>Autor</dd></dl></dd>"),
            "{output}"
        );
        assert!(
            output.contains("<dt>description</dt><dd>Linha um.\nLinha dois.\n</dd>"),
            "{output}"
        );
        assert!(
            output.contains("&lt;script&gt;teste&lt;/script&gt;"),
            "{output}"
        );
        assert!(!output.contains("<script>"), "{output}");
        assert!(
            output.contains("</details>\n<h1>Documento</h1>"),
            "{output}"
        );
        assert!(output.contains("href=\"guia.md\""), "{output}");
    }

    #[test]
    fn uses_top_level_name_when_metadata_has_no_readable_title() {
        for title in ["", "title: ''\n", "title: null\n", "title: [um, dois]\n"] {
            let output = html(&format!(
                "---\n{title}autor:\n  name: Autor\nname: 'Projeto <A> & B'\n---\n# Documento"
            ));
            assert!(
                output.contains("<summary>Projeto &lt;A&gt; &amp; B</summary>"),
                "{output}"
            );
        }
        let output = html("---\nautor:\n  name: Autor\n---\n# Documento");
        assert!(output.contains("<summary>Metadados</summary>"), "{output}");
    }

    #[test]
    fn preserves_delimiters_and_metadata_that_cannot_be_structured() {
        for source in [
            "---\ntexto simples\n---\n# Documento",
            "Texto\n\n---\ntitle: Documento\n---",
            "---\ntitle: Sem delimitador de fechamento\n# Documento",
        ] {
            assert!(!html(source).contains("sm-metadados"), "{source}");
        }
        let output = html("---\na: &first conteúdo\nb: *first\n---\n# Documento");
        assert!(
            output
                .contains("<p class=\"sm-metadados__fonte\">a: &amp;first conteúdo\nb: *first</p>"),
            "{output}"
        );
        assert!(output.contains("<h1>Documento</h1>"), "{output}");
    }

    #[test]
    fn rejects_oversize_and_invalid_utf8_with_explicit_json_errors() {
        let too_large = vec![b'a'; 1_048_577];
        let value: serde_json::Value = serde_json::from_str(&render_json(&too_large)).unwrap();
        assert_eq!(
            value,
            serde_json::json!({"version": 1, "error": "input exceeds 1048576 bytes"})
        );
        let invalid: serde_json::Value = serde_json::from_str(&render_json(&[0xff])).unwrap();
        assert_eq!(
            invalid,
            serde_json::json!({"version": 1, "error": "input is not valid UTF-8"})
        );
        assert!(
            serde_json::from_str::<serde_json::Value>(&render_json(&vec![b'a'; 1_048_576]))
                .unwrap()["html"]
                .is_string()
        );
        assert_eq!(html(""), "");
    }

    #[test]
    fn images_are_text_placeholders_without_fetchable_attributes() {
        let output = html("![**café** <script>](https://remote.example/a.png \"title\")\n\n[![nested](https://remote.example/b)](https://example.com)");
        assert!(!output.contains("<img"));
        assert!(!output.contains("src="));
        assert!(!output.contains("<script>"));
        assert!(output.contains("https://remote.example/a.png"));
        assert!(output.contains("café"));
        assert!(output.contains("&lt;script&gt;"));
        assert!(output.contains("nested"));
    }

    #[test]
    fn links_reject_unapproved_schemes_and_control_characters() {
        for url in [
            "javascript:alert(1)",
            "JaVaScRiPt:alert(1)",
            "data:text/html,x",
            "vbscript:x",
            "ftp://x",
            "java&#x09;script:x",
            "https://x/&#x7f;",
            "java%0ascript:x",
        ] {
            let output = html(&format!("[rótulo](<{url}>)"));
            assert!(!output.contains("href="), "{url}: {output}");
            assert!(output.contains("rótulo"));
        }
        for url in [
            "https://example.com",
            "http://example.com",
            "mailto:a@b.com",
            "#parte",
            "./a.md",
            "../b.md",
            "/a",
            "?q=1",
            "arquivo.md",
            "HTTPS://example.com",
        ] {
            assert!(html(&format!("[ok](<{url}>)")).contains("href="), "{url}");
        }
    }

    #[test]
    fn links_preserve_encoded_spaces_and_unicode_without_allowing_controls() {
        let destination = "docs/ação%20e%20espaços.md#exemplo";
        let output = html(&format!("[Guia]({destination})"));
        assert!(
            output.contains("href=\"docs/a%C3%A7%C3%A3o%20e%20espa%C3%A7os.md#exemplo\""),
            "{output}"
        );
        for control in ["%00", "%09", "%0a", "%0D", "%1f", "%7F"] {
            assert!(!html(&format!("[Não](docs/a{control}b.md)")).contains("href="));
        }
    }

    #[test]
    fn raw_html_is_visible_text_never_active() {
        let output =
            html("<script>alert(1)</script>\n\nOi <img src=x onerror=alert(1)> <b>texto</b>\n");
        assert!(!output.contains("<script>"));
        assert!(!output.contains("<img"));
        assert!(!output.contains("<b>"));
        assert!(output.contains("&lt;script&gt;alert(1)&lt;/script&gt;"));
        assert!(output.contains("&lt;img src=x onerror=alert(1)&gt;"));
    }

    #[test]
    fn renders_tables() {
        let output = html("| Nome | Valor |\n| --- | ---: |\n| café | 2 |\n");
        assert!(output.contains("<table>"));
        assert!(output.contains("<th>Nome</th>"));
        assert!(output.contains("<td>café</td>"));
    }

    #[test]
    fn renders_headings_paragraphs_lists_code_and_unicode() {
        let output = html(
            "# Olá 🦀\n\nTexto **forte**.\n\n- um\n- dois\n\n```rust\nlet x = \"<script>\";\n```\n",
        );
        assert!(output.contains("<h1>Olá 🦀</h1>"));
        assert!(output.contains("<p>Texto <strong>forte</strong>.</p>"));
        assert!(output.contains("<ul>\n<li>um</li>\n<li>dois</li>\n</ul>"));
        assert!(
            output.contains(
                "<pre><code class=\"language-rust\">let x = \"&lt;script&gt;\";\n</code></pre>"
            ),
            "{output}"
        );
    }
}
