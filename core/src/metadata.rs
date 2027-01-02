use std::str::Chars;
use yaml_rust2::parser::{Event, Parser};
use yaml_rust2::scanner::TScalarStyle;

pub fn render_front_matter<'a>(source: &'a str, output: &mut String) -> &'a str {
    let Some((metadata, body)) = split_front_matter(source) else {
        return source;
    };

    let mut yaml = Parser::new_from_str(metadata);
    if !matches!(next(&mut yaml), Some(Event::StreamStart))
        || !matches!(next(&mut yaml), Some(Event::DocumentStart))
        || !matches!(next(&mut yaml), Some(Event::MappingStart(..)))
    {
        return source;
    }

    output.push_str("<details class=\"sm-metadados\">\n");
    let content_start = output.len();
    let mut summary = Summary::default();
    if render_mapping(&mut yaml, output, 0, Some(&mut summary)).is_none()
        || !matches!(next(&mut yaml), Some(Event::DocumentEnd))
        || !matches!(next(&mut yaml), Some(Event::StreamEnd))
    {
        // Preserve unsupported or malformed YAML as readable text, without resolving aliases.
        output.truncate(content_start);
        output.push_str("<p class=\"sm-metadados__fonte\">");
        escape(metadata.trim_end(), output);
        output.push_str("</p>\n");
    }
    let mut label = String::from("<summary>");
    escape(
        summary
            .title
            .as_deref()
            .or(summary.name.as_deref())
            .unwrap_or("Metadados"),
        &mut label,
    );
    label.push_str("</summary>\n");
    output.insert_str(content_start, &label);
    output.push_str("</details>\n");
    body
}

#[derive(Default)]
struct Summary {
    title: Option<String>,
    name: Option<String>,
}

impl Summary {
    fn capture(&mut self, key: &str, event: &Event) {
        let slot = match key {
            "title" => &mut self.title,
            "name" => &mut self.name,
            _ => return,
        };
        let Event::Scalar(value, style, ..) = event else {
            return;
        };
        let value = value.trim();
        if slot.is_none()
            && !value.is_empty()
            && (*style != TScalarStyle::Plain
                || (value != "~" && !value.eq_ignore_ascii_case("null")))
        {
            *slot = Some(value.to_owned());
        }
    }
}

fn split_front_matter(source: &str) -> Option<(&str, &str)> {
    let (opening, rest) = source.trim_start_matches('\u{feff}').split_once('\n')?;
    if opening.trim_end() != "---" {
        return None;
    }
    let mut offset = 0;
    for line in rest.split_inclusive('\n') {
        if matches!(line.trim_end(), "---" | "...") {
            return Some((&rest[..offset], &rest[offset + line.len()..]));
        }
        offset += line.len();
    }
    None
}

fn next(yaml: &mut Parser<Chars<'_>>) -> Option<Event> {
    yaml.next_token().ok().map(|(event, _)| event)
}

fn render_mapping(
    yaml: &mut Parser<Chars<'_>>,
    output: &mut String,
    depth: usize,
    mut summary: Option<&mut Summary>,
) -> Option<()> {
    output.push_str("<dl>");
    loop {
        match next(yaml)? {
            Event::MappingEnd => break,
            Event::Scalar(key, ..) => {
                output.push_str("<dt>");
                escape(&key, output);
                output.push_str("</dt><dd>");
                let value = next(yaml)?;
                if let Some(summary) = summary.as_deref_mut() {
                    summary.capture(&key, &value);
                }
                render_value(value, yaml, output, depth + 1)?;
                output.push_str("</dd>");
            }
            _ => return None,
        }
    }
    output.push_str("</dl>");
    Some(())
}

fn render_value(
    event: Event,
    yaml: &mut Parser<Chars<'_>>,
    output: &mut String,
    depth: usize,
) -> Option<()> {
    if depth > 16 {
        return None;
    }
    match event {
        Event::Scalar(value, ..) => escape(&value, output),
        Event::MappingStart(..) => render_mapping(yaml, output, depth, None)?,
        Event::SequenceStart(..) => {
            output.push_str("<ul>");
            loop {
                let item = next(yaml)?;
                if item == Event::SequenceEnd {
                    break;
                }
                output.push_str("<li>");
                render_value(item, yaml, output, depth + 1)?;
                output.push_str("</li>");
            }
            output.push_str("</ul>");
        }
        _ => return None,
    }
    Some(())
}

fn escape(text: &str, output: &mut String) {
    for ch in text.chars() {
        match ch {
            '&' => output.push_str("&amp;"),
            '<' => output.push_str("&lt;"),
            '>' => output.push_str("&gt;"),
            _ => output.push(ch),
        }
    }
}
