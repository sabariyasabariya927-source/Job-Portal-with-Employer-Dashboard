import React, { useEffect, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import Sidebar from "./Sidebar";
import InlineBanner from "./components/InlineBanner";
import { useAuth } from "./context/AuthContext";
import { extractErrorMessage } from "./utils/formatters";
import API_BASE_URL from "./config/api";
import "./AdminPages.css";

const EMPTY_COMPANY = { companyName: "", description: "", location: "", website: "", categoryID: "", employerID: "" };

function Companies() {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const [companies, setCompanies] = useState([]);
  const [categories, setCategories] = useState([]);
  const [employers, setEmployers] = useState([]);
  const [banner, setBanner] = useState(null);

  const [companyForm, setCompanyForm] = useState(null);
  const [editingCompanyId, setEditingCompanyId] = useState(null);

  const [newCategoryName, setNewCategoryName] = useState("");
  const [editingCategory, setEditingCategory] = useState(null);

  const fetchData = async () => {
    try {
      const [companiesRes, categoriesRes, employersRes] = await Promise.all([
        axios.get(`${API_BASE_URL}/api/companies`),
        axios.get(`${API_BASE_URL}/api/categories`),
        axios.get(`${API_BASE_URL}/api/employers`)
      ]);
      setCompanies(companiesRes.data || []);
      setCategories(categoriesRes.data || []);
      setEmployers(employersRes.data || []);
    } catch (error) {
      console.error("COMPANY API ERROR:", error);
      setBanner({
        type: "error",
        text: extractErrorMessage(error, "Unable to load companies and categories right now.")
      });
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const getCategoryName = (categoryID) => {
    const cat = categories.find((c) => String(c.categoryID) === String(categoryID));
    return cat ? cat.categoryName : "Uncategorized";
  };

  const handleSaveCompany = async (e) => {
    e.preventDefault();
    if (!companyForm) return;
    setBanner(null);

    if (!companyForm.companyName.trim()) {
      setBanner({ type: "warning", text: "Company name is required." });
      return;
    }
    if (!companyForm.employerID) {
      setBanner({ type: "warning", text: "Please select an employer for this company." });
      return;
    }

    const payload = {
      companyName: companyForm.companyName.trim(),
      description: companyForm.description.trim(),
      location: companyForm.location.trim(),
      website: companyForm.website.trim(),
      categoryID: companyForm.categoryID ? Number(companyForm.categoryID) : null,
      employerID: Number(companyForm.employerID)
    };

    try {
      if (editingCompanyId != null) {
        await axios.put(`${API_BASE_URL}/api/companies/${editingCompanyId}`, payload);
        setBanner({ type: "success", text: "Company updated successfully." });
      } else {
        await axios.post(`${API_BASE_URL}/api/companies/add`, payload);
        setBanner({ type: "success", text: "Company added successfully." });
      }
      setCompanyForm(null);
      setEditingCompanyId(null);
      await fetchData();
    } catch (error) {
      setBanner({
        type: "error",
        text: extractErrorMessage(error, "Could not save company right now.")
      });
    }
  };

  const handleDeleteCompany = async (companyID) => {
    if (!window.confirm(`Delete company #${companyID}?`)) return;
    setBanner(null);
    try {
      await axios.delete(`${API_BASE_URL}/api/companies/${companyID}`);
      setBanner({ type: "success", text: "Company deleted successfully." });
      setCompanies((prev) => prev.filter((c) => String(c.companyID) !== String(companyID)));
    } catch (error) {
      setBanner({
        type: "error",
        text: extractErrorMessage(error, "Failed to delete company.")
      });
    }
  };

  const handleAddCategory = async (e) => {
    e.preventDefault();
    if (!newCategoryName.trim()) {
      setBanner({ type: "warning", text: "Please enter a category name." });
      return;
    }
    setBanner(null);
    try {
      await axios.post(`${API_BASE_URL}/api/categories/add`, { categoryName: newCategoryName.trim() });
      setNewCategoryName("");
      setBanner({ type: "success", text: "Category added successfully." });
      await fetchData();
    } catch (error) {
      setBanner({
        type: "error",
        text: extractErrorMessage(error, "Could not add category.")
      });
    }
  };

  const handleUpdateCategory = async (e) => {
    e.preventDefault();
    if (!editingCategory || !editingCategory.categoryName.trim()) {
      setBanner({ type: "warning", text: "Category name cannot be empty." });
      return;
    }
    setBanner(null);
    try {
      await axios.put(`${API_BASE_URL}/api/categories/${editingCategory.categoryID}`, {
        categoryName: editingCategory.categoryName.trim()
      });
      setEditingCategory(null);
      setBanner({ type: "success", text: "Category updated successfully." });
      await fetchData();
    } catch (error) {
      setBanner({
        type: "error",
        text: extractErrorMessage(error, "Could not update category.")
      });
    }
  };

  const handleDeleteCategory = async (categoryID) => {
    if (!window.confirm(`Delete category #${categoryID}?`)) return;
    setBanner(null);
    try {
      await axios.delete(`${API_BASE_URL}/api/categories/${categoryID}`);
      setBanner({ type: "success", text: "Category deleted successfully." });
      setCategories((prev) => prev.filter((c) => String(c.categoryID) !== String(categoryID)));
    } catch (error) {
      setBanner({
        type: "error",
        text: extractErrorMessage(error, "Failed to delete category. It may be used by existing jobs or companies.")
      });
    }
  };

  return (
    <div style={{ minHeight: "100vh", backgroundColor: "#f5f7fa", fontFamily: "Arial, sans-serif" }}>
      <Sidebar activePage="Companies" onLogout={handleLogout} />

      <div className="admin-main">
        <div style={{ backgroundColor: "#ffffff", padding: "20px 30px", borderBottom: "1px solid #ddd" }}>
          <h1 style={{ margin: 0, color: "#17232d" }}>Companies &amp; Categories</h1>
          <p style={{ margin: "5px 0 0", color: "#777" }}>Manage registered companies and job categories</p>
        </div>

        <div className="admin-page-content" style={{ padding: "30px" }}>
          <InlineBanner banner={banner} onDismiss={() => setBanner(null)} />

          <div className="admin-stats-grid">
            <div style={cardStyle}>
              <p style={{ margin: 0, color: "#777" }}>🏢 Total Companies</p>
              <h2 style={{ margin: "10px 0 0", fontSize: "32px" }}>{companies.length}</h2>
            </div>
            <div style={cardStyle}>
              <p style={{ margin: 0, color: "#777" }}>🗂️ Job Categories</p>
              <h2 style={{ margin: "10px 0 0", fontSize: "32px" }}>{categories.length}</h2>
            </div>
          </div>

          {/* COMPANIES */}
          <div style={{ ...cardStyle, marginBottom: "28px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px", marginBottom: "14px" }}>
              <h2 style={{ margin: 0 }}>🏢 Registered Companies</h2>
              <button
                type="button"
                className="admin-btn admin-btn-success"
                onClick={() => {
                  setEditingCompanyId(null);
                  setCompanyForm({ ...EMPTY_COMPANY, employerID: employers[0]?.employerID ? String(employers[0].employerID) : "" });
                }}
              >
                + Add Company
              </button>
            </div>

            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr style={{ backgroundColor: "#f0f2f4" }}>
                    <th style={thStyle}>ID</th>
                    <th style={thStyle}>COMPANY NAME</th>
                    <th style={thStyle}>LOCATION</th>
                    <th style={thStyle}>CATEGORY</th>
                    <th style={thStyle}>WEBSITE</th>
                    <th style={thStyle}>ACTIONS</th>
                  </tr>
                </thead>
                <tbody>
                  {companies.length === 0 ? (
                    <tr>
                      <td colSpan="6" style={{ padding: "30px", textAlign: "center", color: "#777" }}>
                        No companies found
                      </td>
                    </tr>
                  ) : (
                    companies.map((company) => (
                      <tr key={company.companyID}>
                        <td style={tdStyle}>#{company.companyID}</td>
                        <td style={tdStyle}>
                          <strong>{company.companyName}</strong>
                          <div style={{ color: "#64748b", fontSize: "12px", marginTop: "3px" }}>
                            {company.description || company.companyDescription || "No description available"}
                          </div>
                        </td>
                        <td style={tdStyle}>{company.location || "Not specified"}</td>
                        <td style={tdStyle}>{getCategoryName(company.categoryID)}</td>
                        <td style={tdStyle}>
                          {company.website ? (
                            <a href={company.website} target="_blank" rel="noopener noreferrer">
                              {company.website}
                            </a>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td style={{ ...tdStyle, whiteSpace: "nowrap" }}>
                          <button
                            type="button"
                            className="admin-btn admin-btn-primary"
                            style={{ marginRight: "6px" }}
                            onClick={() => {
                              setEditingCompanyId(company.companyID);
                              setCompanyForm({
                                companyName: company.companyName || "",
                                description: company.description || "",
                                location: company.location || "",
                                website: company.website || "",
                                categoryID: company.categoryID != null ? String(company.categoryID) : "",
                                employerID: company.employerID != null ? String(company.employerID) : ""
                              });
                            }}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="admin-btn admin-btn-danger"
                            onClick={() => handleDeleteCompany(company.companyID)}
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* CATEGORIES */}
          <div style={cardStyle}>
            <h2 style={{ marginTop: 0 }}>🗂️ Job Categories</h2>
            <form onSubmit={handleAddCategory} className="admin-toolbar">
              <input
                type="text"
                className="admin-input"
                placeholder="New category name (e.g., Data Engineering)"
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                aria-label="New category name"
              />
              <button type="submit" className="admin-btn admin-btn-success">+ Add Category</button>
            </form>

            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr style={{ backgroundColor: "#f0f2f4" }}>
                    <th style={thStyle}>ID</th>
                    <th style={thStyle}>CATEGORY NAME</th>
                    <th style={thStyle}>ACTIONS</th>
                  </tr>
                </thead>
                <tbody>
                  {categories.length === 0 ? (
                    <tr>
                      <td colSpan="3" style={{ padding: "24px", textAlign: "center", color: "#777" }}>
                        No categories found
                      </td>
                    </tr>
                  ) : (
                    categories.map((cat) => (
                      <tr key={cat.categoryID}>
                        <td style={tdStyle}>#{cat.categoryID}</td>
                        <td style={tdStyle}>
                          {editingCategory && String(editingCategory.categoryID) === String(cat.categoryID) ? (
                            <form onSubmit={handleUpdateCategory} style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                              <input
                                type="text"
                                className="admin-input"
                                value={editingCategory.categoryName}
                                onChange={(e) => setEditingCategory({ ...editingCategory, categoryName: e.target.value })}
                                required
                              />
                              <button type="submit" className="admin-btn admin-btn-primary">Save</button>
                              <button type="button" className="admin-btn admin-btn-muted" onClick={() => setEditingCategory(null)}>Cancel</button>
                            </form>
                          ) : (
                            <strong>{cat.categoryName}</strong>
                          )}
                        </td>
                        <td style={{ ...tdStyle, whiteSpace: "nowrap" }}>
                          <button
                            type="button"
                            className="admin-btn admin-btn-primary"
                            style={{ marginRight: "6px" }}
                            onClick={() => setEditingCategory({ ...cat })}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="admin-btn admin-btn-danger"
                            onClick={() => handleDeleteCategory(cat.categoryID)}
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {companyForm && (
        <div className="admin-modal-backdrop" onClick={() => setCompanyForm(null)}>
          <div className="admin-modal" role="dialog" aria-modal="true" aria-label="Company Form" onClick={(e) => e.stopPropagation()}>
            <h2 style={{ marginTop: 0 }}>{editingCompanyId != null ? "Edit Company" : "Add Company"}</h2>
            <form onSubmit={handleSaveCompany}>
              <div className="admin-form-grid">
                <input
                  type="text"
                  className="admin-input admin-form-full"
                  placeholder="Company Name"
                  maxLength={150}
                  value={companyForm.companyName}
                  onChange={(e) => setCompanyForm({ ...companyForm, companyName: e.target.value })}
                  required
                />
                <textarea
                  className="admin-input admin-form-full"
                  placeholder="Description"
                  style={{ height: "80px", resize: "vertical" }}
                  value={companyForm.description}
                  onChange={(e) => setCompanyForm({ ...companyForm, description: e.target.value })}
                />
                <select
                  className="admin-select"
                  value={companyForm.employerID}
                  onChange={(e) => setCompanyForm({ ...companyForm, employerID: e.target.value })}
                  required
                >
                  <option value="">Select Employer</option>
                  {employers.map((emp) => (
                    <option key={emp.employerID} value={emp.employerID}>
                      #{emp.employerID} — {emp.companyName}
                    </option>
                  ))}
                </select>
                <select
                  className="admin-select"
                  value={companyForm.categoryID}
                  onChange={(e) => setCompanyForm({ ...companyForm, categoryID: e.target.value })}
                >
                  <option value="">Uncategorized</option>
                  {categories.map((cat) => (
                    <option key={cat.categoryID} value={cat.categoryID}>{cat.categoryName}</option>
                  ))}
                </select>
                <input
                  type="text"
                  className="admin-input"
                  placeholder="Location"
                  value={companyForm.location}
                  onChange={(e) => setCompanyForm({ ...companyForm, location: e.target.value })}
                />
                <input
                  type="text"
                  className="admin-input"
                  placeholder="Website (https://...)"
                  maxLength={200}
                  value={companyForm.website}
                  onChange={(e) => setCompanyForm({ ...companyForm, website: e.target.value })}
                />
              </div>
              <div style={{ display: "flex", gap: "10px", marginTop: "16px" }}>
                <button type="submit" className="admin-btn admin-btn-primary">
                  {editingCompanyId != null ? "Save Changes" : "Add Company"}
                </button>
                <button type="button" className="admin-btn admin-btn-muted" onClick={() => setCompanyForm(null)}>Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

const cardStyle = { backgroundColor: "#ffffff", padding: "25px", borderRadius: "10px", boxShadow: "0 2px 10px rgba(0,0,0,0.08)" };
const thStyle = { padding: "14px", textAlign: "left", borderBottom: "1px solid #ddd", fontSize: "13px" };
const tdStyle = { padding: "14px", borderBottom: "1px solid #eee" };

export default Companies;
