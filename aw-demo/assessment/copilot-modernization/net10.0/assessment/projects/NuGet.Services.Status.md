# src/NuGet.Services.Status/NuGet.Services.Status.csproj

[← Back to the assessment index](../../assessment.md)

## Project Info

- **Current Target Framework:** net472;netstandard2.0
- **Proposed Target Framework:** net472;netstandard2.0;net10.0
- **SDK-style**: True
- **Project Kind:** ClassLibrary
- **Dependencies**: 0
- **Dependants**: 0
- **Number of Files**: 0
- **Number of Files with Incidents**: 1
- **Lines of Code**: 0
- **Estimated LOC to modify**: 0+ (at least 0.0% of the project)

## Dependency Graph

Legend:
📦 SDK-style project
⚙️ Classic project

```mermaid
flowchart TB
    subgraph current["NuGet.Services.Status.csproj"]
        MAIN["<b>📦&nbsp;NuGet.Services.Status.csproj</b><br/><small>net472;netstandard2.0</small>"]
        click MAIN "../projects/NuGet.Services.Status.md"
    end

```

## API Compatibility

| Category | Count | Impact |
| :--- | :---: | :--- |
| 🔴 Binary Incompatible | 0 | High - Require code changes |
| 🟡 Source Incompatible | 0 | Medium - Needs re-compilation and potential conflicting API error fixing |
| 🔵 Behavioral change | 0 | Low - Behavioral changes that may require testing at runtime |
| ✅ Compatible | 991 |  |
| ***Total APIs Analyzed*** | ***991*** |  |

## NuGet Package Issues

| Package | Current Version | Suggested Version | Severity | Issue |
| :--- | :---: | :---: | :---: | :--- |
| Microsoft.NETFramework.ReferenceAssemblies | 1.0.3 | — | 🔴 Mandatory | NuGet package is incompatible |
| Newtonsoft.Json | 13.0.3 | 13.0.4 | 🟡 Potential | NuGet package upgrade is recommended |

Every project affected by these packages, and the versions the repository settles on: [aggregate NuGet packages](../nuget/aggregate-packages.md).

